// AJOUTÉ : tout le fichier. Le nœud « Encart » : une boîte colorée avec un libellé, dans laquelle ON PEUT TAPER.
import { Node, mergeAttributes } from "@tiptap/core"; // Node = classe de base ; mergeAttributes = fusion des attributs HTML

// Les 4 variantes autorisées. Le libellé affiché (Info, Astuce, Attention, Danger) est écrit par le CSS,
// à partir de data-variant : rien à stocker dans le HTML, et rien à traduire côté éditeur.
export const CALLOUT_VARIANTS = ["info", "tip", "warning", "danger"] as const;
export type CalloutVariant = (typeof CALLOUT_VARIANTS)[number];

// Ramène n'importe quelle valeur à une variante connue (info par défaut)
const normalizeVariant = (value: unknown): CalloutVariant =>
  CALLOUT_VARIANTS.includes(value as CalloutVariant) ? (value as CalloutVariant) : "info";

export const Callout = Node.create({
  name: "callout", // identifiant interne (utilisé par le menu)
  group: "block", // un bloc, comme un paragraphe
  content: "block+", // des paragraphes à l'intérieur : c'est ce qui le rend éditable (plusieurs lignes possibles)
  defining: true, // le bloc garde son type quand on colle du texte dedans

  // La seule information mémorisée : la variante (info / astuce / attention / danger)
  addAttributes() {
    return {
      variant: {
        default: "info", // sans attribut, un encart est un encart « Info »
        parseHTML: (element: HTMLElement) => normalizeVariant(element.getAttribute("data-variant")), // LECTURE
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-variant": normalizeVariant(attributes.variant), // ÉCRITURE
        }),
      },
    };
  },

  // LECTURE : retrouver un encart dans du HTML déjà enregistré (doit reconnaître ce que renderHTML produit)
  parseHTML() {
    return [{ tag: "div.callout" }]; // le contrat de journal.css : <div class="callout" data-variant="…">
  },

  // ÉCRITURE : le HTML produit. Le « 0 » est le trou où TipTap place les paragraphes saisis.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "callout" }, HTMLAttributes), 0];
  },

  // AJOUTÉ : Ctrl/Cmd + Entrée = sortir de l'encart vers un paragraphe juste dessous
  addKeyboardShortcuts() {
    return {
      "Mod-Enter": ({ editor }) => {
        // on n'intervient que si le curseur est dans un encart
        if (!editor.isActive(this.name)) return false;
        const { $from } = editor.state.selection; // position du curseur

        // on remonte les parents jusqu'à trouver l'encart
        let depth = $from.depth;
        while (depth > 0 && $from.node(depth).type.name !== this.name) depth--;
        if (depth === 0) return false; // pas d'encart trouvé : comportement normal

        const after = $from.after(depth); // position juste après l'encart
        return editor
          .chain()
          .insertContentAt(after, { type: "paragraph" }) // crée le paragraphe sous l'encart
          .focus(after + 1) // place le curseur dedans
          .run();
      },
    };
  },
});
