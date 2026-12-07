import { mergeAttributes } from "@tiptap/react"
import TiptapHorizontalRule from "@tiptap/extension-horizontal-rule"

export const HorizontalRule = TiptapHorizontalRule.extend({
  // MODIFIÉ : on récupère HTMLAttributes du nœud pour y laisser passer les attributs GLOBAUX de
  // la grille des articles (data-span / data-pos). Sans ça, le séparateur ne pourrait pas être
  // réglé ni relu.
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(this.options.HTMLAttributes, HTMLAttributes, { "data-type": this.name }),
      ["hr"],
    ]
  },
})

export default HorizontalRule
