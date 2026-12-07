// AJOUTÉ : tout le fichier. Le bloc « Fiche récap » : quatre lignes libellé + valeur.
import { Node, mergeAttributes } from "@tiptap/core";
import { enterNextField } from "@/lib/tiptap-field-nav";

// --- Le conteneur : exactement 4 lignes ---
export const Recap = Node.create({
  name: "recap",
  group: "block",
  content: "recapItem{4}",
  defining: true,

  parseHTML() {
    return [{ tag: "div.recap" }];
  },

  // MODIFIÉ : HTMLAttributes fusionné à la main pour que les attributs globaux de la grille
  // (data-span / data-pos) soient bien écrits dans le HTML enregistré.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "recap" }, HTMLAttributes), 0];
  },
});

// --- Une ligne : libellé (petites majuscules) puis valeur ---
export const RecapItem = Node.create({
  name: "recapItem",
  content: "rcLabel rcValue",

  parseHTML() {
    return [{ tag: "div.recap-item" }];
  },

  renderHTML() {
    return ["div", { class: "recap-item" }, 0];
  },
});

// --- Le libellé (11 px, majuscules espacées : réglé par le CSS) ---
export const RecapLabel = Node.create({
  name: "rcLabel",
  content: "text*",
  marks: "",

  parseHTML() {
    return [{ tag: "span.rc-label" }];
  },

  renderHTML() {
    return ["span", { class: "rc-label" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});

// --- La valeur (le texte libre de la ligne) ---
export const RecapValue = Node.create({
  name: "rcValue",
  content: "text*",
  marks: "",

  parseHTML() {
    return [{ tag: "span.rc-value" }];
  },

  renderHTML() {
    return ["span", { class: "rc-value" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});
