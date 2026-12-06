// AJOUTÉ : tout le fichier. Nœud « stickerAnchor » : un Memoji libre posé sur l'article.
//
// Contrat HTML (le même en base, dans l'éditeur et sur la page publique) :
//   <div class="sticker-anchor" data-sticker="4" data-x="62" data-y="-4" data-w="18" data-r="-7"></div>
// L'image n'existe JAMAIS en base : elle est fabriquée à l'affichage (NodeView ici, journal-html.ts
// côté public) à partir de l'id. Retirer un Memoji de la bibliothèque ne casse donc aucun article.
import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import {
  STICKER_DEFAULTS,
  normalizeStickerAttrs,
  stickerAttrsFromElement,
  stickerDataAttrs,
  type StickerAttrs,
} from "@/lib/sticker-attributes";
import { StickerAnchorView } from "@/components/tiptap-node/sticker-node/sticker-anchor-node";

// Ce que l'extension garde en mémoire pendant la vie de l'éditeur :
// le rappel fourni par l'éditeur pour ouvrir le tiroir Memoji depuis la NodeView.
export type StickerStorage = {
  onRequestPick?: () => void; // « Changer de pose » (branché en phase 2)
};

// Déclaration des commandes pour que `editor.commands.insertSticker(...)` soit typé.
declare module "@tiptap/core" {
  // La mémoire de l'extension (ici : le rappel « Changer de pose ») est accessible par
  // editor.storage.stickerAnchor — c'est le nom du nœud, comme dans les extensions officielles.
  interface Storage {
    stickerAnchor: StickerStorage;
  }

  interface Commands<ReturnType> {
    stickerAnchor: {
      // Insère un sticker ; tous les réglages sont facultatifs (défauts x=70, y=0, w=18, r=0).
      // L'id s'appelle `sticker`, mais `id` est aussi accepté (forme insertSticker({ id })).
      insertSticker: (attrs?: Partial<StickerAttrs> & { id?: number }) => ReturnType;
      // Bascule l'aperçu mobile (colonne de l'éditeur forcée à 390 px)
      setStickerMobilePreview: (enabled: boolean) => ReturnType;
    };
  }
}

export const StickerAnchor = Node.create<Record<string, never>, StickerStorage>({
  name: "stickerAnchor",
  group: "block", // un bloc, comme un paragraphe
  atom: true, // atome : pas de texte à l'intérieur, tout se règle par attributs
  draggable: true, // le déplacement se fait aussi au clavier/glisser natif de TipTap
  selectable: true, // un clic le sélectionne (puis Suppr pour l'enlever)
  defining: true, // il garde son type quand on colle du contenu autour

  // Les réglages du sticker. Aucun n'a de `renderHTML` : c'est `renderHTML()` du nœud qui écrit
  // les data-* (une seule source de vérité, voir stickerDataAttrs).
  addAttributes() {
    return {
      sticker: { default: STICKER_DEFAULTS.sticker }, // id du Memoji, 1 à 999
      x: { default: STICKER_DEFAULTS.x }, // % de la largeur de colonne
      y: { default: STICKER_DEFAULTS.y }, // unités de largeur de colonne (1 unité = 1cqw)
      w: { default: STICKER_DEFAULTS.w }, // % de la largeur de colonne
      r: { default: STICKER_DEFAULTS.r }, // degrés
      flip: { default: false }, // miroir horizontal
      hideMobile: { default: false }, // masqué sous 600 px
      layer: { default: "front" }, // « front » (défaut) ou « back »
    };
  },

  // LECTURE : on relit les data-* déjà enregistrés et on les borne.
  // Aucune vérification contre la bibliothèque : seulement un entier de 1 à 999.
  parseHTML() {
    return [
      {
        tag: "div.sticker-anchor",
        getAttrs: (element) => stickerAttrsFromElement(element as Element),
      },
    ];
  },

  // ÉCRITURE : le contrat HTML exact (le div est vide : il ne contient jamais d'image en base).
  renderHTML({ node }) {
    return ["div", mergeAttributes({ class: "sticker-anchor" }, stickerDataAttrs(node.attrs as StickerAttrs))];
  },

  // La vue dans l'éditeur (poignées, mini-menu) est un composant React.
  addNodeView() {
    return ReactNodeViewRenderer(StickerAnchorView);
  },

  addStorage() {
    return {}; // le rappel « Changer de pose » est posé par simple-editor.tsx
  },

  addCommands() {
    return {
      // Insertion à la position du curseur, avec les défauts demandés (x=70, y=0, w=18, r=0)
      insertSticker:
        (attrs = {}) =>
        ({ commands }) => {
          // `id` est un alias de `sticker` : les deux formes marchent.
          const { id, ...rest } = attrs as Partial<StickerAttrs> & { id?: number };
          // normalizeStickerAttrs borne tout : un appel depuis la console ne peut pas injecter
          // une valeur hors limites dans le document.
          const safe = normalizeStickerAttrs({ ...STICKER_DEFAULTS, ...rest, sticker: rest.sticker ?? id });
          return commands.insertContent({ type: this.name, attrs: safe });
        },

      // Aperçu mobile : on ne touche qu'à une classe CSS sur la racine de l'éditeur.
      setStickerMobilePreview:
        (enabled) =>
        ({ editor }) => {
          editor.view.dom.classList.toggle("is-mobile-preview", enabled);
          return true;
        },
    };
  },
});
