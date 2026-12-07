// AJOUTÉ : tout le fichier. Le bloc « Verdict » : un cadre, l'étiquette VERDICT sur le bord haut,
// et trois colonnes (Points forts / Limites / Pour qui). Les titres des colonnes sont écrits PAR LE CSS
// (n-ième colonne) : ils ne sont donc jamais stockés en base et restent identiques partout.
import { Node, mergeAttributes } from "@tiptap/core";
import { enterNextField } from "@/lib/tiptap-field-nav";

// --- Le conteneur : cadre 2 px + 3 colonnes ---
export const Verdict = Node.create({
  name: "verdict",
  group: "block",
  content: "vcCol{3}",
  defining: true,

  parseHTML() {
    return [{ tag: "div.verdict" }];
  },

  // MODIFIÉ : HTMLAttributes fusionné à la main pour que les attributs globaux de la grille
  // (data-span / data-pos) soient bien écrits dans le HTML enregistré.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "verdict" }, HTMLAttributes), 0];
  },
});

// --- Une colonne : son titre vient du CSS, son texte est éditable ---
export const VerdictColumn = Node.create({
  name: "vcCol",
  content: "text*",

  parseHTML() {
    return [{ tag: "div.vc-col" }];
  },

  renderHTML() {
    return ["div", { class: "vc-col" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});
