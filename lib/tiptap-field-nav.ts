// AJOUTÉ : tout le fichier. Petit confort commun aux blocs « à cases » (chiffres clés, fiche récap,
// chronologie, avant/après, verdict) : dans ces blocs, les champs sont côte à côte et non des paragraphes.
// La touche Entrée n'y coupe donc rien : elle passe au champ SUIVANT, puis sort du bloc.
import type { Editor } from "@tiptap/core"; // le type de l'éditeur, sans embarquer TipTap

/**
 * Entrée dans un champ nommé `fieldName` :
 *  1) on saute au champ suivant À L'INTÉRIEUR du même bloc ;
 *  2) s'il n'y en a plus, on crée un paragraphe juste sous le bloc et on y place le curseur.
 * Renvoie false (comportement normal) si le curseur n'est pas dans un champ de ce nom.
 */
export function enterNextField(editor: Editor, fieldName: string): boolean {
  const { $from } = editor.state.selection; // position du curseur
  if ($from.parent.type.name !== fieldName) return false; // pas dans un de ces champs : on ne fait rien

  // On remonte jusqu'au bloc de premier niveau (celui qu'on peut quitter)
  let depth = $from.depth;
  while (depth > 1) depth--;
  if (depth < 1) return false;

  const block = $from.node(depth); // le bloc conteneur
  const blockStart = $from.before(depth); // position juste avant lui

  // Premier champ (nœud texte) qui commence APRÈS le curseur, à l'intérieur du bloc
  let target: number | null = null;
  editor.state.doc.nodesBetween(
    blockStart + 1,
    blockStart + block.nodeSize - 1,
    (node, pos) => {
      if (target !== null) return false; // déjà trouvé : on arrête de descendre
      if (node.isTextblock && pos > $from.pos) {
        target = pos + 1; // +1 = l'intérieur du champ
        return false;
      }
      return true;
    }
  );

  if (target !== null) return editor.chain().focus().setTextSelection(target).run();

  // Plus de champ : on sort du bloc vers un paragraphe juste dessous
  const after = blockStart + block.nodeSize;
  return editor
    .chain()
    .insertContentAt(after, { type: "paragraph" })
    .focus(after + 1)
    .run();
}
