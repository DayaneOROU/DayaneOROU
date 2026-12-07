"use client";

// AJOUTÉ : tout le fichier. La vue éditeur d'un sticker Memoji.
//
// Même géométrie que la page publique (voir styles/journal.css) : l'ancre est un bloc de
// hauteur 0, l'image est en position absolue à l'intérieur. On peut donc poser un Memoji
// n'importe où sans pousser le texte.
//
// Règle d'or : on n'écrit les attributs qu'AU RELÂCHEMENT (un seul pas d'historique, donc un
// seul Ctrl+Z pour annuler tout un déplacement).
import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { memojiUrl } from "@/lib/memoji";
import { STICKER_LIMITS, normalizeStickerAttrs, type StickerAttrs } from "@/lib/sticker-attributes";
import "@/components/tiptap-node/sticker-node/sticker-anchor-node.scss";

// Les trois gestes possibles à la souris
type DragMode = "move" | "resize" | "rotate";

// Ce qu'on mémorise au début d'un geste
type DragState = {
  mode: DragMode;
  pointerX: number; // position de la souris au départ (px écran)
  pointerY: number;
  attrs: StickerAttrs; // réglages au départ
  colWidth: number; // largeur de la colonne au départ (px) : sert à convertir les pixels
  centerX: number; // centre de l'image au départ (pour la rotation)
  centerY: number;
  startAngle: number; // angle souris/centre au départ (degrés)
};

export function StickerAnchorView({ node, editor, selected, updateAttributes, deleteNode, getPos }: NodeViewProps) {
  // Les réglages lus depuis le document (toujours normalisés : rien de hors bornes ne peut entrer)
  const attrs = normalizeStickerAttrs(node.attrs as StickerAttrs);

  // Réglages « en cours de geste » : ils ne servent qu'à l'affichage pendant le déplacement
  const [draft, setDraft] = useState<StickerAttrs | null>(null);
  // Image absente du bucket : on garde le nœud et on affiche un repère pointillé
  const [broken, setBroken] = useState(false);

  const dragRef = useRef<DragState | null>(null); // geste en cours
  const imageRef = useRef<HTMLImageElement | null>(null); // pour mesurer le centre réel
  const draftRef = useRef<StickerAttrs | null>(null); // copie lisible dans les écouteurs

  // Ce qui est affiché : le brouillon pendant un geste, sinon le document
  const shown = draft ?? attrs;

  // AJOUTÉ : on retente l'image quand l'id change (« Changer de pose »).
  // (Déclaré APRÈS `shown` : la dépendance est lue pendant le rendu.)
  useEffect(() => {
    setBroken(false);
  }, [shown.sticker]);

  // AJOUTÉ : URL de l'image, et détection d'une URL vide (variable d'environnement absente).
  // Dans ce cas on montre tout de suite le repère : jamais un nœud muet.
  const src = memojiUrl(shown.sticker);
  const invalidUrl = !src || src.includes("undefined");

  // Largeur de la colonne de texte (px). 1 unité de data-y = 1 % de cette largeur (1cqw).
  const columnWidth = useCallback(() => {
    const width = (editor.view.dom as HTMLElement).clientWidth;
    return width > 0 ? width : 1; // jamais 0 : évite une division par zéro
  }, [editor]);

  // --- Début d'un geste -----------------------------------------------------
  const startDrag = useCallback(
    (event: ReactPointerEvent, mode: DragMode) => {
      event.preventDefault(); // empêche le glisser natif du navigateur
      event.stopPropagation(); // la sélection du nœud est gérée juste après

      // Un clic sélectionne le sticker (pour que Suppr marche et que le cadre apparaisse)
      const pos = getPos();
      if (typeof pos === "number") editor.commands.setNodeSelection(pos);

      const colWidth = columnWidth();
      const box = imageRef.current?.getBoundingClientRect();
      const centerX = box ? box.left + box.width / 2 : event.clientX;
      const centerY = box ? box.top + box.height / 2 : event.clientY;

      dragRef.current = {
        mode,
        pointerX: event.clientX,
        pointerY: event.clientY,
        attrs,
        colWidth,
        centerX,
        centerY,
        startAngle: (Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180) / Math.PI,
      };
      setDraft(attrs); // on entre en mode « aperçu »
      draftRef.current = attrs;
    },
    [attrs, columnWidth, editor, getPos]
  );

  // --- Pendant le geste (écouteurs sur la fenêtre : la souris peut sortir du bloc) ---
  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;

      // Pixels de souris → unités du document
      const dxPercent = ((event.clientX - drag.pointerX) / drag.colWidth) * 100; // 1 % de colonne
      const dyUnits = ((event.clientY - drag.pointerY) / drag.colWidth) * 100; // 1 cqw

      let next: StickerAttrs = drag.attrs;

      if (drag.mode === "move") {
        // Déplacement : x en % de colonne, y en cqw. normalizeStickerAttrs borne le résultat.
        next = normalizeStickerAttrs({
          ...drag.attrs,
          x: drag.attrs.x + dxPercent,
          y: drag.attrs.y + dyUnits,
        });
      } else if (drag.mode === "resize") {
        // Redimensionnement : la largeur suit la souris ; la hauteur suit le ratio de l'image
        // (le CSS met height:auto), donc le ratio est conservé sans calcul supplémentaire.
        next = normalizeStickerAttrs({ ...drag.attrs, w: drag.attrs.w + dxPercent });
      } else {
        // Rotation : angle autour du centre, ajouté à l'angle de départ
        const angle = (Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX) * 180) / Math.PI;
        next = normalizeStickerAttrs({ ...drag.attrs, r: drag.attrs.r + (angle - drag.startAngle) });
      }

      setDraft(next); // affichage immédiat…
      draftRef.current = next; // …et mémorisation pour le relâchement
    };

    const onUp = () => {
      if (!dragRef.current) return;
      const finalAttrs = draftRef.current; // le dernier état calculé
      dragRef.current = null;
      setDraft(null);
      draftRef.current = null;

      // UN SEUL updateAttributes ici : un seul pas d'historique pour tout le geste
      if (finalAttrs) updateAttributes(finalAttrs);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [updateAttributes]);

  // --- Clavier : flèches pour l'ajustement fin, Suppr pour enlever -----------
  useEffect(() => {
    if (!selected) return; // seulement quand le sticker est sélectionné

    const onKeyDown = (event: KeyboardEvent) => {
      const step = event.shiftKey ? 0.5 : 1; // Maj = ajustement plus fin
      let next: StickerAttrs | null = null;

      if (event.key === "ArrowLeft") next = normalizeStickerAttrs({ ...attrs, x: attrs.x - step });
      else if (event.key === "ArrowRight") next = normalizeStickerAttrs({ ...attrs, x: attrs.x + step });
      else if (event.key === "ArrowUp") next = normalizeStickerAttrs({ ...attrs, y: attrs.y - step });
      else if (event.key === "ArrowDown") next = normalizeStickerAttrs({ ...attrs, y: attrs.y + step });
      else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        deleteNode(); // retire le nœud (Ctrl+Z le ramène)
        return;
      } else {
        return; // autre touche : on ne fait rien
      }

      event.preventDefault(); // empêche ProseMirror de déplacer la sélection dans le texte
      if (next) updateAttributes(next);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [attrs, deleteNode, selected, updateAttributes]);

  // Duplique le sticker juste après lui, légèrement décalé pour qu'il soit visible
  const duplicate = useCallback(() => {
    const pos = getPos();
    if (typeof pos !== "number") return;
    editor
      .chain()
      .focus()
      .insertContentAt(pos + node.nodeSize, {
        type: node.type.name,
        attrs: normalizeStickerAttrs({ ...attrs, x: attrs.x + 6 }),
      })
      .run();
  }, [attrs, editor, getPos, node.nodeSize, node.type.name]);

  // Aperçu mobile : classe posée sur la racine de l'éditeur (voir sticker-anchor-node.scss)
  const toggleMobilePreview = useCallback(() => {
    const root = editor.view.dom as HTMLElement;
    root.classList.toggle("is-mobile-preview");
  }, [editor]);

  return (
    <NodeViewWrapper
      as="div"
      className={`sticker-anchor${selected ? " is-selected" : ""}`}
      style={{ "--x": shown.x, "--y": shown.y, "--w": shown.w, "--r": shown.r } as CSSProperties}
      data-sticker={shown.sticker}
      data-x={shown.x}
      data-y={shown.y}
      data-w={shown.w}
      data-r={shown.r}
      data-flip={shown.flip ? "1" : undefined}
      data-hide-mobile={shown.hideMobile ? "1" : undefined}
      data-layer={shown.layer === "back" ? "back" : undefined}
    >
      {broken || invalidUrl ? (
        // Image absente du bucket (ou URL incomplète) : on GARDE le nœud et on montre un repère
        // pointillé. (On ne supprime jamais un sticker : l'image peut revenir.)
        <div className="sticker-missing" role="img" aria-label="Memoji introuvable">
          Memoji introuvable
        </div>
      ) : (
        <img
          ref={imageRef}
          className="sticker-img"
          src={src}
          alt="" // décoratif : le texte se lit très bien sans lui
          aria-hidden="true"
          draggable={false} // le déplacement est géré à la main (plus précis)
          onError={() => setBroken(true)} // fichier absent → repère pointillé
          onPointerDown={(event) => startDrag(event, "move")}
        />
      )}

      {selected && (
        <>
          {/* Poignée du haut : rotation */}
          <button
            type="button"
            className="sticker-handle sticker-handle-rotate"
            title="Faire pivoter"
            aria-label="Faire pivoter le Memoji"
            onPointerDown={(event) => startDrag(event, "rotate")}
          />
          {/* Poignée du coin : taille (ratio conservé par le CSS) */}
          <button
            type="button"
            className="sticker-handle sticker-handle-resize"
            title="Redimensionner"
            aria-label="Redimensionner le Memoji"
            onPointerDown={(event) => startDrag(event, "resize")}
          />

          {/* Mini-menu flottant du sticker sélectionné */}
          <div className="sticker-menu" contentEditable={false}>
            <button
              type="button"
              onClick={() => editor.storage.stickerAnchor?.onRequestPick?.()}
              title="Choisir un autre Memoji pour ce sticker"
            >
              Changer de pose
            </button>
            <button type="button" onClick={() => updateAttributes({ flip: !attrs.flip })}>
              {attrs.flip ? "Retirer le miroir" : "Miroir"}
            </button>
            <button type="button" onClick={duplicate}>
              Dupliquer
            </button>
            <button type="button" onClick={() => updateAttributes({ hideMobile: !attrs.hideMobile })}>
              {attrs.hideMobile ? "Afficher sur mobile" : "Masquer sur mobile"}
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ layer: attrs.layer === "back" ? "front" : "back" })}
            >
              {attrs.layer === "back" ? "Passer devant" : "Passer derrière"}
            </button>
            <button type="button" onClick={toggleMobilePreview} title="Voir l'article comme sur un téléphone">
              Aperçu mobile
            </button>
            <button type="button" className="is-danger" onClick={() => deleteNode()}>
              Supprimer
            </button>
          </div>
        </>
      )}
    </NodeViewWrapper>
  );
}

// Bornes exportées pour l'interface (les mêmes que le CSS et le public)
export const STICKER_BOUNDS = STICKER_LIMITS;
