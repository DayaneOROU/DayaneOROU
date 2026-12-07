// AJOUTÉ : tout le fichier. Le bloc « Avant / Après » : deux cartes en DM Mono.
// Les libellés AVANT / APRÈS sont écrits par le CSS depuis data-kind : rien à stocker en base.
import { Node, mergeAttributes } from "@tiptap/core";
import { enterNextField } from "@/lib/tiptap-field-nav";

// --- Le conteneur : deux cartes ---
export const BeforeAfter = Node.create({
  name: "beforeAfter",
  group: "block",
  content: "baCard{2}", // exactement deux cartes : avant, après
  defining: true,

  parseHTML() {
    return [{ tag: "div.before-after" }];
  },

  // MODIFIÉ : HTMLAttributes est désormais fusionné à la main. Sans lui, les attributs GLOBAUX
  // (data-span / data-pos de la grille des articles) seraient jetés à l'écriture du HTML.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "before-after" }, HTMLAttributes), 0];
  },
});

// --- Une carte : son côté (before / after) et son texte ---
export const BeforeAfterCard = Node.create({
  name: "baCard",
  content: "text*",

  addAttributes() {
    return {
      kind: {
        default: "before",
        // LECTURE : tout ce qui n'est pas « after » devient « before »
        parseHTML: (element: HTMLElement) =>
          element.getAttribute("data-kind") === "after" ? "after" : "before",
        // ÉCRITURE
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-kind": attributes.kind === "after" ? "after" : "before",
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div.ba-card" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "ba-card" }, HTMLAttributes), 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});
