// AJOUTÉ : tout le fichier. Le bloc « Chiffres clés » : trois cartes, un grand nombre et son libellé.
// Un nœud conteneur + un nœud par carte + deux champs (nombre / libellé), tous éditables sur place.
import { Node, mergeAttributes } from "@tiptap/core";
import { enterNextField } from "@/lib/tiptap-field-nav"; // Entrée = champ suivant

// --- Le conteneur : exactement 3 cartes ---
export const KeyFigures = Node.create({
  name: "keyFigures",
  group: "block",
  content: "keyFigure{3}", // {3} : le bloc a toujours trois cartes (impossible d'en perdre une par erreur)
  defining: true,

  parseHTML() {
    return [{ tag: "div.key-figures" }]; // le contrat de journal.css
  },

  // MODIFIÉ : HTMLAttributes fusionné à la main pour que les attributs globaux de la grille
  // (data-span / data-pos) soient bien écrits dans le HTML enregistré.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "key-figures" }, HTMLAttributes), 0];
  },
});

// --- Une carte : le grand nombre puis le libellé ---
export const KeyFigure = Node.create({
  name: "keyFigure",
  content: "kfNum kfLabel", // les deux champs, dans cet ordre

  parseHTML() {
    return [{ tag: "div.kf-card" }];
  },

  renderHTML() {
    return ["div", { class: "kf-card" }, 0];
  },
});

// --- Le grand nombre (Archivo Black 24 px, réglé par le CSS) ---
export const KeyFigureNum = Node.create({
  name: "kfNum",
  content: "text*",
  marks: "", // pas de gras/italique : la taille et la graisse viennent du CSS

  parseHTML() {
    return [{ tag: "span.kf-num" }];
  },

  // une <span> stylée en bloc : la sémantique reste celle d'un texte
  renderHTML() {
    return ["span", { class: "kf-num" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});

// --- Le libellé sous le nombre ---
export const KeyFigureLabel = Node.create({
  name: "kfLabel",
  content: "text*",
  marks: "",

  parseHTML() {
    return [{ tag: "span.kf-label" }];
  },

  renderHTML() {
    return ["span", { class: "kf-label" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});
