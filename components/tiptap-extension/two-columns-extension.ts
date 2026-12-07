// Extension "2 colonnes" : structure simple pour mettre deux blocs côte à côte
import { Node, mergeAttributes } from "@tiptap/core";

export const TwoColumns = Node.create({
  name: "twoColumns",
  group: "block",
  content: "block block", // exactement 2 blocs (gauche et droite)
  defining: true,

  addAttributes() {
    return {
      ratio: {
        default: "50-50", // ratio par défaut : 50% / 50%
        parseHTML: (element: HTMLElement) => element.getAttribute("data-ratio") || "50-50",
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-ratio": attributes.ratio || "50-50",
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div.two-columns" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({ class: "two-columns" }, HTMLAttributes),
      [
        "div",
        { class: "two-columns-left" },
        0, // premier bloc
      ],
      [
        "div",
        { class: "two-columns-right" },
        1, // deuxième bloc
      ],
    ];
  },

  addKeyboardShortcuts() {
    return {
      "Mod-Alt-C": () => {
        // Ctrl/Cmd + Alt + C : insérer 2 colonnes
        return this.editor.commands.insertContent({
          type: this.name,
          content: [
            { type: "paragraph" }, // bloc gauche vide
            { type: "paragraph" }, // bloc droit vide
          ],
        });
      },
    };
  },
});
