// AJOUTÉ : tout le fichier. Les deux attributs de grille, posés d'un coup sur TOUS les blocs
// concernés : `span` (1, 2 ou 3 colonnes) et `pos` (left, center, right).
//
// Pourquoi une extension à attributs GLOBAUX plutôt que deux attributs dans chaque fichier de
// nœud ? Parce que la liste des blocs concernés vit dans lib/block-spans.ts : ajouter un bloc à
// la grille ne demande alors aucune modification ici.
//
// Ce qui est enregistré en base, sur chaque bloc :
//   <p data-span="1" data-pos="center">…</p>
// Aucun attribut n'est écrit tant que le bloc n'a pas été réglé : les anciens articles restent
// exactement tels qu'ils sont, et prennent leur largeur par défaut (voir la règle CSS par type).
import { Extension } from "@tiptap/core";
import { GRID_BLOCK_NAMES, parsePos, parseSpan } from "@/lib/block-spans";

export const ArticleGrid = Extension.create({
  name: "articleGrid",

  addGlobalAttributes() {
    return [
      {
        // Tous les blocs de la table de référence (lib/block-spans.ts)
        types: GRID_BLOCK_NAMES,

        attributes: {
          // Largeur en colonnes visibles. null = « jamais réglé » → le défaut du type s'applique.
          span: {
            default: null,
            // LECTURE : on ne fait confiance à rien, on ne garde que 1, 2 ou 3
            parseHTML: (element: HTMLElement) => parseSpan(element.getAttribute("data-span")),
            // ÉCRITURE : seulement si le bloc a été réglé (rien à écrire sinon)
            renderHTML: (attributes: Record<string, unknown>) => {
              const span = parseSpan(attributes.span);
              return span ? { "data-span": String(span) } : {};
            },
          },

          // Position horizontale. null = jamais réglée : le type reprend SA place par défaut
          // (le texte à gauche, une note en marge à droite — voir lib/block-spans.ts).
          // On écrit désormais aussi « left » : depuis que certaines places par défaut sont à
          // droite, « left » est une information réelle et non plus une absence d'information.
          pos: {
            default: null,
            parseHTML: (element: HTMLElement) => parsePos(element.getAttribute("data-pos")),
            renderHTML: (attributes: Record<string, unknown>) => {
              const pos = parsePos(attributes.pos);
              return pos ? { "data-pos": pos } : {};
            },
          },
        },
      },
    ];
  },
});
