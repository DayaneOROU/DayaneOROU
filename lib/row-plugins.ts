// AJOUTÉ (phase 8) : la logique des deux plugins de la Rangée, isolée ici — sans React, sans
// DOM. Pourquoi ? Parce qu'elle doit être VÉRIFIABLE : ce fichier se compile seul et se teste
// avec prosemirror-state, sans navigateur. row-extension.ts ne fait plus que la brancher.
import type { EditorState } from "@tiptap/pm/state";
import type { Selection, Transaction } from "@tiptap/pm/state";
import { TextSelection } from "@tiptap/pm/state";

/**
 * Garantit qu'une colonne se termine TOUJOURS par un champ de texte (paragraphe).
 *
 * Pourquoi c'est nécessaire : une colonne dont le dernier bloc est atomique (image, vidéo,
 * sticker, encart…) n'offre AUCUNE position de curseur en fin de colonne. On ne peut alors ni
 * cliquer dedans, ni y insérer quoi que ce soit : la colonne devient morte.
 *
 * @param newState l'état APRÈS la transaction
 * @returns une transaction de correction, ou null s'il n'y a rien à faire
 */
export function ensureTrailingParagraphs(newState: EditorState): Transaction | null {
  // Positions où il faudra insérer un paragraphe (fin du CONTENU de la colonne concernée).
  const aCorriger: number[] = [];

  newState.doc.descendants((node, pos) => {
    if (node.type.name !== "rowColumn") return true; // on continue le parcours

    const derniere = node.lastChild;
    // Deux cas qui rendent la colonne injoignable :
    //   - colonne vide (le schéma l'interdit, mais on ne parie pas dessus) ;
    //   - dernier enfant ATOMIQUE : aucun emplacement de curseur après lui.
    const besoin = node.childCount === 0 || derniere === null || !derniere.isTextblock;

    // pos + nodeSize - 1 = la position juste avant la balise fermante, donc la FIN du contenu.
    if (besoin) aCorriger.push(pos + node.nodeSize - 1);
    return true;
  });

  if (aCorriger.length === 0) return null; // tout va bien : aucune transaction

  const tr = newState.tr;
  // De la fin vers le début : chaque insertion décale les positions qui suivent, donc partir
  // du dernier point garantit que tous les points restent justes.
  for (const finContenu of aCorriger.slice().reverse()) {
    tr.insert(finContenu, newState.schema.nodes.paragraph.create());
  }
  return tr;
}

/**
 * Calcule la sélection à poser quand les flèches droite/bas sont pressées à la FIN d'une
 * colonne : le curseur doit passer AU DÉBUT de la colonne suivante, au lieu de sauter hors de
 * la rangée (les deux nœuds sont `isolating`, ce qui coupe le déplacement naturel).
 *
 * @returns la sélection à appliquer, ou null si ProseMirror doit faire son comportement normal
 * (TextSelection.near renvoie le type générique `Selection` : on garde ce type.)
 */
export function nextColumnSelection(state: EditorState): Selection | null {
  const selection = state.selection;
  if (!selection.empty) return null; // une vraie sélection : comportement natif

  const { $from } = selection;

  // Quelle colonne contient le curseur ? On cherche la profondeur du nœud « rowColumn ».
  let depthColonne = -1;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === "rowColumn") {
      depthColonne = d;
      break;
    }
  }
  if (depthColonne < 0) return null; // hors d'une rangée : rien à faire

  // « Être à la fin de la colonne » se lit en deux conditions simples, plutôt qu'en comparant
  // des positions calculées à la main (source d'erreurs) :
  //   1. le curseur est dans le DERNIER bloc de la colonne ;
  //   2. il est à la fin du contenu de ce bloc.
  const colonne = $from.node(depthColonne);
  const dernierBloc = colonne.childCount - 1;
  if ($from.index(depthColonne) !== dernierBloc) return null; // pas dans le dernier bloc
  if ($from.parentOffset !== $from.parent.content.size) return null; // pas à la fin du texte

  // La rangée qui porte cette colonne, et le rang de la colonne dedans.
  const posRangee = $from.before(depthColonne - 1);
  const rangee = state.doc.nodeAt(posRangee);
  if (!rangee || rangee.type.name !== "row") return null;
  const rang = $from.index(depthColonne - 1);
  if (rang >= rangee.childCount - 1) return null; // dernière colonne : comportement natif

  // after(depthColonne) = la position juste APRÈS cette colonne, donc le DÉBUT de la suivante.
  // +1 : on entre dans la colonne suivante.
  const $suivante = state.doc.resolve($from.after(depthColonne) + 1);

  // bias 1 : on cherche la position de curseur la plus proche EN AVANÇANT, donc le début du
  // premier bloc de la colonne suivante.
  return TextSelection.near($suivante, 1);
}
