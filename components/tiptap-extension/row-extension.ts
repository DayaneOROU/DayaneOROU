// AJOUTÉ (phase 2) : le bloc « Rangée » — il remplace l'ancien nœud « twoColumns ».
//
// Une rangée contient 1 à 3 colonnes. La grille interne fait 6 unités : chaque colonne déclare
// le nombre d'unités qu'elle occupe (2, 3, 4 ou 6). Une rangée dont la somme des unités vaut 6
// remplit la largeur ; en dessous, elle peut être calée à gauche, au centre ou à droite.
//
// Contrat HTML (le même en base, dans l'éditeur et sur la page publique) :
//   <div class="row-columns" data-row="" data-align="center">
//     <div data-span="4">…blocs…</div>
//     <div data-span="2">…blocs…</div>
//   </div>
// Les data-* sont volontairement des noms simples : ils pourront être mis en liste blanche
// le jour où un nettoyeur HTML sera branché dans lib/journal-html.ts.
//
// ANCIEN BALISAGE (compatibilité) : un article qui contient encore
//   <div class="two-columns" data-ratio="50-50">
//     <div class="two-columns-left">…</div><div class="two-columns-right">…</div>
//   </div>
// se recharge sans perte : il est relu comme une rangée 3 + 3 (voir parseHTML ci-dessous).
import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { RowView } from "@/components/tiptap-node/row-node/row-node";
// Les bornes et les dispositions (fichier neutre, pour éviter un import circulaire).
import { normalizeAlign, normalizeSpan } from "@/lib/row-layouts";
// PHASE 8 : la logique des deux plugins de colonne (fichier pur, testable sans DOM).
import { ensureTrailingParagraphs, nextColumnSelection } from "@/lib/row-plugins";

// ---------------------------------------------------------------- lecture de la sélection

/**
 * La position où un BLOC peut être posé, vue depuis la sélection.
 *
 * C'est la brique qui rend les rangées utilisables : le conteneur de blocs n'est pas toujours
 * le document. On cherche donc le PREMIER ancêtre qui accepte des blocs — `doc` ou `rowColumn` —
 * et on renvoie le début du bloc courant dans ce conteneur.
 *
 *   - curseur dans un paragraphe ordinaire -> avant ce paragraphe, à la racine ;
 *   - curseur DANS UNE COLONNE             -> avant ce paragraphe, DANS la colonne.
 *
 * Sans cela, « + Insérer » posait tout avant la rangée et l'on ne pouvait jamais rien mettre
 * dans une colonne (c'était le défaut signalé).

 * @param state état de l'éditeur
 * @returns la position d'insertion, toujours valide pour un bloc
 */
export function blockInsertPos(state: EditorState): number {
  const { $from } = state.selection;
  if ($from.depth === 0) return 0; // document vide : on insère au début

  // On remonte la pile : premier ancêtre dont le type est un conteneur de blocs.
  for (let depth = $from.depth; depth > 0; depth--) {
    const parent = $from.node(depth - 1); // le parent du nœud de profondeur `depth`
    if (parent.type.name === "doc" || parent.type.name === "rowColumn") {
      return $from.before(depth); // début du bloc courant, dans ce conteneur
    }
  }
  return 0; // repli : ne devrait jamais arriver (doc est toujours ancêtre)
}

/**
 * La position juste APRÈS le bloc de premier niveau qui contient la sélection, donc à la RACINE.
 * Sert à insérer une rangée ou un Memoji sans jamais les poser dans une colonne.
 */
export function rootInsertPos(state: EditorState): number {
  const { $from } = state.selection;
  if ($from.depth === 0) return state.doc.content.size; // sélection hors de tout bloc : fin du document
  // before(1) + nodeSize = la fin du bloc racine courant (voir sticker-extension.ts)
  return Math.min($from.before(1) + $from.node(1).nodeSize, state.doc.content.size);
}

/**
 * Le nœud « rangée » qui contient le curseur, avec sa position absolue.
 * `null` si le curseur n'est pas dans une rangée. Sert aux commandes et aux menus.
 */
export function findRowAt(state: EditorState): { node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  // On remonte la pile des parents : le premier nœud nommé « row » est celui qui nous occupe.
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === "row") {
      return { node, pos: $from.before(depth) };
    }
  }
  return null;
}

/**
 * Vrai si le curseur est dans une colonne de 2 unités (la plus étroite).
 * Sert à refuser les images, captures et galeries : leur largeur minimale ne passe pas.
 */
export function isInNarrowColumn(state: EditorState): boolean {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === "rowColumn") {
      return normalizeSpan(node.attrs.span) === 2; // seule la colonne de 2 unités est refusée
    }
  }
  return false; // hors d'une colonne : rien à refuser
}

/** Un paragraphe vide : le contenu par défaut d'une colonne, jamais une colonne « morte ». */
function isEmptyParagraph(node: PMNode): boolean {
  return node.type.name === "paragraph" && node.content.size === 0;
}

/** Position du premier champ de texte à partir de `from` : pour poser le curseur après insertion. */
function firstTextblockPos(doc: PMNode, from: number): number {
  let target: number | null = null;
  doc.nodesBetween(from, Math.min(doc.content.size, from + 800), (node, pos) => {
    if (target !== null) return false; // déjà trouvé : on arrête le parcours
    if (node.isTextblock) {
      target = pos + 1; // +1 = l'intérieur du champ
      return false;
    }
    return true;
  });
  return target ?? from;
}

// ---------------------------------------------------------------- nœud « rangée »

export interface RowOptions {
  /** À mettre à false pour désactiver le raccourci clavier d'insertion. */
  enableShortcut: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    row: {
      /** Insère une rangée à la disposition donnée (par défaut 3 + 3) et pose le curseur dedans. */
      insertRow: (spans?: number[]) => ReturnType;
      /** Change la disposition de la rangée qui contient le curseur (le contenu est conservé). */
      setRowLayout: (spans: number[]) => ReturnType;
      /** Aligne la rangée (sans effet si elle remplit déjà les 6 unités). */
      setRowAlign: (align: "left" | "center" | "right") => ReturnType;
      /** Supprime la rangée entière qui contient le curseur. */
      deleteRow: () => ReturnType;
    };
  }
}

export const Row = Node.create<RowOptions>({
  name: "row",
  group: "block", // une rangée est un bloc comme un paragraphe : elle se place dans la feuille
  content: "rowColumn+", // 1 à 3 colonnes (le maximum est borné par les commandes)
  defining: true, // une rangée garde son type quand on colle du contenu autour
  isolating: true, // le curseur ne traverse pas la frontière : c'est ce qui rend le gapcursor utile
  draggable: true, // on peut la déplacer d'un bloc à l'autre

  addOptions() {
    return { enableShortcut: true };
  },

  addAttributes() {
    return {
      align: {
        default: "left", // par défaut : calée à gauche
        parseHTML: (element: HTMLElement) => normalizeAlign(element.getAttribute("data-align")),
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-align": normalizeAlign(attributes.align),
        }),
      },
    };
  },

  parseHTML() {
    return [
      // Nouveau balisage : <div class="row-columns" data-row …>
      { tag: "div[data-row]", priority: 60 },
      // ANCIEN balisage : <div class="two-columns"> : relu comme une rangée (3 + 3 par défaut).
      { tag: "div.two-columns", priority: 60 },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    // On écrit data-row (marqueur) et data-align (alignement). La classe row-columns porte la
    // grille CSS, la même dans l'éditeur et sur la page publique.
    return [
      "div",
      mergeAttributes({ class: "row-columns", "data-row": "" }, HTMLAttributes),
      0, // les colonnes se placent ici
    ];
  },

  addNodeView() {
    // Vue React : elle apporte le menu flottant (disposition, alignement, suppression).
    // Le HTML enregistré reste celui de renderHTML ci-dessus : la page publique n'en sait rien.
    return ReactNodeViewRenderer(RowView);
  },

  addCommands() {
    return {
      // Insère une rangée au début du bloc de premier niveau qui contient le curseur.
      insertRow:
        (spans = [3, 3]) =>
        ({ state, chain }) => {
          // On insère APRÈS le bloc racine courant : jamais dans une colonne (même si le
          // curseur y est). Une rangée à l'intérieur d'une colonne est interdite.
          const pos = rootInsertPos(state);

          // Une colonne par entrée : chacune démarre avec un paragraphe vide (jamais une colonne morte).
          const columns = spans.map((span) => ({
            type: "rowColumn",
            attrs: { span: normalizeSpan(span) },
            content: [{ type: "paragraph" }],
          }));

          return chain()
            .insertContentAt(pos, { type: "row", attrs: { align: "left" }, content: columns })
            .focus()
            .command(({ tr }) => {
              // Curseur dans le premier champ de la première colonne.
              tr.setSelection(TextSelection.near(tr.doc.resolve(firstTextblockPos(tr.doc, pos))));
              return true;
            })
            .run();
        },

      // Change la disposition en CONSERVANT le contenu déjà écrit.
      setRowLayout:
        (spans) =>
        ({ state, tr, dispatch }) => {
          const found = findRowAt(state);
          if (!found) return false; // curseur hors d'une rangée : rien à faire

          const { node: rowNode, pos: rowPos } = found;

          // 1. On lit le contenu de chaque colonne actuelle (une liste de blocs par colonne).
          //    Les blocs sont repris TELS QUELS : un Memoji garde tous ses attributs, et un
          //    Memoji posé hors des colonnes n'est jamais concerné par ce remplacement.
          const oldColumns: PMNode[][] = [];
          rowNode.forEach((column) => {
            const blocks: PMNode[] = [];
            column.forEach((block) => blocks.push(block));
            oldColumns.push(blocks);
          });

          // 2. Une nouvelle colonne par unité demandée ; on y replace le contenu de même rang.
          //    (toJSON : on repasse par du JSON pour reconstruire un document neuf et propre.)
          const newColumns: { span: number; blocks: Record<string, unknown>[] }[] = spans.map(
            (span, index) => ({
              span: normalizeSpan(span),
              // Si l'ancienne colonne existait, on garde ses blocs ; sinon un paragraphe vide.
              blocks: oldColumns[index]?.length
                ? oldColumns[index].map((block) => block.toJSON() as Record<string, unknown>)
                : [{ type: "paragraph" }],
            })
          );

          // 3. Si la nouvelle disposition a MOINS de colonnes, on ne jette rien : les blocs des
          //    colonnes en trop sont ajoutés à la fin de la dernière colonne (sauf paragraphes vides).
          for (let index = spans.length; index < oldColumns.length; index++) {
            const last = newColumns[newColumns.length - 1];
            const leftovers = oldColumns[index]
              .filter((block) => !isEmptyParagraph(block)) // on jette seulement les vides
              .map((block) => block.toJSON() as Record<string, unknown>);
            if (leftovers.length) {
              last.blocks.push(...leftovers);
            }
          }

          // 4. Une colonne ne doit jamais rester sans bloc : on garantit un paragraphe vide.
          newColumns.forEach((column) => {
            if (!column.blocks.length) column.blocks.push({ type: "paragraph" });
          });

          // 5. On remplace la rangée entière en un seul pas d'historique (un seul Ctrl+Z).
          const nextRow = state.schema.nodeFromJSON({
            ...rowNode.toJSON(),
            content: newColumns.map((column) => ({
              type: "rowColumn",
              attrs: { span: column.span },
              content: column.blocks,
            })),
          });
          if (dispatch) {
            tr.replaceWith(rowPos, rowPos + rowNode.nodeSize, nextRow);
            dispatch(tr);
          }
          return true;
        },

      // Aligne la rangée. L'attribut est toujours écrit ; le CSS ne l'applique que sous 6 unités.
      setRowAlign:
        (align) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { align: normalizeAlign(align) }),

      // Supprime la rangée entière — c'est la seule façon de retirer une colonne unique.
      deleteRow:
        () =>
        ({ commands }) =>
          commands.deleteNode(this.name),
    };
  },

  addKeyboardShortcuts(): Record<string, () => boolean> {
    if (!this.options.enableShortcut) return {}; // raccourci désactivable par configuration
    return {
      // Ctrl/Cmd + Alt + R : insérer une rangée 3 + 3 (l'ancien raccourci était Mod-Alt-C)
      "Mod-Alt-r": () => this.editor.commands.insertRow([3, 3]),
    };
  },

  addProseMirrorPlugins() {
    return [
      // PHASE 8 — une colonne se termine toujours par un champ de texte éditable.
      // La logique vit dans lib/row-plugins.ts (testable sans navigateur) ; ici, on la branche.
      new Plugin({
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some((tr) => tr.docChanged)) return null; // rien n'a bougé : rien à faire
          return ensureTrailingParagraphs(newState);
        },
      }),

      // PHASE 8 — flèches droite/bas en fin de colonne : on passe à la colonne suivante.
      new Plugin({
        props: {
          handleKeyDown: (view, event) => {
            // Seules ces deux touches sont concernées ; tout le reste suit le comportement natif.
            if (event.key !== "ArrowRight" && event.key !== "ArrowDown") return false;

            // nextColumnSelection renvoie null si le curseur n'est pas à la fin d'une colonne
            // qui a une voisine : on laisse alors ProseMirror faire son travail habituel.
            const suivante = nextColumnSelection(view.state);
            if (!suivante) return false;

            view.dispatch(view.state.tr.setSelection(suivante).scrollIntoView());
            return true; // on a géré la touche
          },
        },
      }),

      // GARDE-FOU (phases 5 et 2) : pas d'imbrication, pas de Memoji dans une colonne.
      new Plugin({
        // GARDE-FOU, deux règles dans la même transaction :
        //   1. une rangée ne peut pas être posée DANS une colonne (pas d'imbrication) ;
        //   2. un Memoji (stickerAnchor) ne peut pas être posé DANS une colonne (phase 5).
        // On refuse la transaction fautive plutôt que de supprimer du contenu après coup :
        // le glisser-déposer échoue donc proprement et le nœud revient à sa place d'origine.
        filterTransaction: (transaction, state) => {
          if (!transaction.docChanged) return true; // rien n'est déplacé : on laisse passer

          // Règle 1 : aucune rangée imbriquée en plus.
          if (countNestedRows(transaction.doc) > countNestedRows(state.doc)) return false;

          // Règle 2 (phase 5) : aucun Memoji glissé dans une colonne en plus.
          // La comparaison AVANT/APRÈS est essentielle : un document ancien qui contiendrait
          // déjà un sticker dans une colonne reste éditable, il n'est pas bloqué en bloc.
          if (countStickersInColumns(transaction.doc) > countStickersInColumns(state.doc)) return false;

          return true; // transaction saine
        },
      }),
    ];
  },
});

/**
 * Compte les Memoji dont le parent est une colonne — donc placés DANS une rangée (interdit).
 * Un Memoji reste un bloc de la feuille : il se pose entre deux blocs racine, jamais dans une
 * colonne où sa géométrie (1 % de la largeur, 1cqw) n'aurait plus de sens.
 */
function countStickersInColumns(doc: PMNode): number {
  let count = 0;
  doc.descendants((node, pos) => {
    if (node.type.name !== "stickerAnchor") return true; // on continue le parcours
    if (doc.resolve(pos).parent.type.name === "rowColumn") count++; // Memoji dans une colonne
    return true;
  });
  return count;
}

/** Compte les rangées dont le parent est une colonne (donc imbriquées : interdit). */
function countNestedRows(doc: PMNode): number {
  let count = 0;
  doc.descendants((node, pos) => {
    if (node.type.name !== "row") return true; // on continue le parcours
    const $pos = doc.resolve(pos);
    if ($pos.parent.type.name === "rowColumn") count++; // rangée dans une colonne
    return true;
  });
  return count;
}

// ---------------------------------------------------------------- nœud « colonne »

export const RowColumn = Node.create({
  name: "rowColumn",
  content: "block+", // n'importe quel bloc existant… (la rangée est exclue par le garde-fou)
  defining: true,
  isolating: true, // le curseur reste dans la colonne : pas de fuite vers la voisine

  addAttributes() {
    return {
      span: {
        default: 2, // la plus petite colonne par défaut
        parseHTML: (element: HTMLElement) => normalizeSpan(element.getAttribute("data-span")),
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-span": String(normalizeSpan(attributes.span)),
        }),
      },
    };
  },

  parseHTML() {
    return [
      // Nouveau balisage : <div data-span="4">
      { tag: "div[data-span]", priority: 60 },
      // ANCIEN balisage : les deux moitiés de « two-columns » deviennent 3 + 3.
      { tag: "div.two-columns-left", priority: 60, attrs: { span: 3 } },
      { tag: "div.two-columns-right", priority: 60, attrs: { span: 3 } },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    // Aucune classe : seule la grille du parent compte, et data-span suffit à la piloter.
    return ["div", mergeAttributes(HTMLAttributes), 0];
  },
});
