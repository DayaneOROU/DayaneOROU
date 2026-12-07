// AJOUTÉ : tout le fichier. Le bloc « Galerie » : trois colonnes d'images de 90 px de haut.
// Les images sont des nœuds à part entière : on peut les sélectionner et les supprimer une par une.
import { Node, mergeAttributes } from "@tiptap/core";

// --- Le conteneur ---
export const Gallery = Node.create({
  name: "gallery",
  group: "block",
  content: "galleryImage+", // au moins une image
  defining: true,

  parseHTML() {
    return [{ tag: "div.gallery" }]; // le contrat de journal.css
  },

  // MODIFIÉ : HTMLAttributes fusionné à la main pour que les attributs globaux de la grille
  // (data-span / data-pos) soient bien écrits dans le HTML enregistré.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "gallery" }, HTMLAttributes), 0];
  },
});

// --- Une image de la galerie (atome : un clic la sélectionne, Suppr la retire) ---
export const GalleryImage = Node.create({
  name: "galleryImage",
  atom: true,
  draggable: true,
  selectable: true,
  priority: 1000, // AVANT l'extension Image : sinon elle pourrait avaler l'<img>

  addAttributes() {
    return {
      src: { default: null }, // URL publique (bucket Supabase)
      alt: { default: "" }, // texte alternatif
    };
  },

  parseHTML() {
    return [
      {
        tag: "img.g-item",
        getAttrs: (el) => {
          const img = el as HTMLImageElement;
          return {
            src: img.getAttribute("src"),
            alt: img.getAttribute("alt") ?? "",
          };
        },
      },
    ];
  },

  renderHTML({ node }) {
    const { src, alt } = node.attrs;
    return ["img", { class: "g-item", src, alt }];
  },
});
