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
      /**
       * Insère un sticker et le SÉLECTIONNE, puis fait défiler jusqu'à lui.
       *
       * Pourquoi ne pas utiliser simplement insertContent() ? Parce qu'il insère À LA SÉLECTION,
       * et que cette sélection peut être inutilisable : curseur perdu après un clic dans le tiroir,
       * NodeSelection sur une image, GapCursor… L'insertion échouait alors en silence
       * (insertContentAt renvoie false sans rien dire). On vise donc toujours une position
       * VALIDE entre deux blocs : juste après le bloc courant, sinon à la fin du document.
       */
      insertSticker:
        (attrs = {}) =>
        ({ editor, commands, state }) => {
          // `id` est un alias de `sticker` : les deux formes marchent.
          const { id, ...rest } = attrs as Partial<StickerAttrs> & { id?: number };
          // normalizeStickerAttrs borne tout : une valeur hors limites ne peut pas entrer.
          const safe = normalizeStickerAttrs({ ...STICKER_DEFAULTS, ...rest, sticker: rest.sticker ?? id });

          const nodeType = editor.schema.nodes[this.name];
          if (!nodeType) return false; // le nœud n'est pas dans le schéma : rien à faire
          const node = nodeType.create(safe);

          // --- 1. Position d'insertion -------------------------------------
          // Le Memoji est un bloc de la FEUILLE : il ne va JAMAIS dans une rangée.
          // On vise donc toujours la position juste APRÈS le bloc de PREMIER NIVEAU (profondeur 1)
          // qui contient la sélection :
          //   - curseur dans un paragraphe ordinaire -> juste après ce paragraphe ;
          //   - curseur DANS UNE COLONNE de rangée   -> juste après la RANGÉE entière, à la racine.
          // C'est exactement le comportement voulu par la phase 5 : la colonne est en profondeur 2,
          // la rangée en profondeur 1, donc en prenant la profondeur 1 on sort de la grille.
          // Aucun message n'est affiché : le Memoji se pose simplement après la rangée.
          const { $from } = state.selection;
          let pos = state.doc.content.size; // repli : fin du document (curseur jamais posé, doc vide)
          if ($from.depth >= 1) {
            // before(1) + nodeSize = la fin du bloc de premier niveau, sans dépendre d'un try/catch.
            pos = $from.before(1) + $from.node(1).nodeSize;
          }
          pos = Math.max(0, Math.min(pos, state.doc.content.size)); // jamais hors bornes

          // --- 2. Insertion --------------------------------------------------
          // insertContentAt accepte un nœud ProseMirror et renvoie false en cas d'échec :
          // on ne suppose donc jamais que c'est passé.
          const inserted = commands.insertContentAt(pos, node);
          if (!inserted) return false;

          // --- 3. Sélection + défilement -------------------------------------
          // Le sticker arrive sélectionné : cadre et poignées visibles tout de suite.
          commands.setNodeSelection(pos);
          commands.scrollIntoView(); // s'il est hors de l'écran, on l'y amène
          return true;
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
