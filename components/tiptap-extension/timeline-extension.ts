// AJOUTÉ : tout le fichier. Le bloc « Chronologie » : une liste ordonnée avec pastille, date et texte.
import { Node, mergeAttributes } from "@tiptap/core";
import { enterNextField } from "@/lib/tiptap-field-nav";

// --- Le conteneur : une liste ordonnée <ol class="timeline"> ---
export const Timeline = Node.create({
  name: "timeline",
  group: "block",
  content: "timelineItem+", // au moins une étape, autant qu'on veut
  defining: true,

  parseHTML() {
    return [{ tag: "ol.timeline" }]; // le contrat de journal.css
  },

  // MODIFIÉ : HTMLAttributes fusionné à la main pour que les attributs globaux de la grille
  // (data-span / data-pos) soient bien écrits dans le HTML enregistré.
  renderHTML({ HTMLAttributes }) {
    return ["ol", mergeAttributes({ class: "timeline" }, HTMLAttributes), 0];
  },
});

// --- Une étape : la date en gras puis le texte ---
export const TimelineItem = Node.create({
  name: "timelineItem",
  content: "tlDate tlText",

  parseHTML() {
    return [{ tag: "li.tl-item" }];
  },

  renderHTML() {
    return ["li", { class: "tl-item" }, 0];
  },
});

// --- La date (en gras, réglé par le CSS) ---
export const TimelineDate = Node.create({
  name: "tlDate",
  content: "text*",
  marks: "",

  parseHTML() {
    return [{ tag: "span.tl-date" }];
  },

  renderHTML() {
    return ["span", { class: "tl-date" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});

// --- Le texte de l'étape (gras / italique autorisés : c'est du texte courant) ---
export const TimelineText = Node.create({
  name: "tlText",
  content: "text*",

  parseHTML() {
    return [{ tag: "span.tl-text" }];
  },

  renderHTML() {
    return ["span", { class: "tl-text" }, 0];
  },

  addKeyboardShortcuts() {
    return { Enter: ({ editor }) => enterNextField(editor, this.name) };
  },
});
