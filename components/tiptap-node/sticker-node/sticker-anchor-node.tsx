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
import {
  STICKER_LIMITS,
  normalizeStickerAttrs,
  wrapAngle,
  type StickerAttrs,
} from "@/lib/sticker-attributes";
import "@/components/tiptap-node/sticker-node/sticker-anchor-node.scss";

// Les trois gestes possibles à la souris
type DragMode = "move" | "resize" | "rotate";

// Pas de la rotation au clavier/bouton et avec Maj enfoncée (en degrés)
const ROTATION_STEP = 15;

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
  rect: DOMRect | null; // boîte de l'image au départ (pour ne pas sortir de la feuille)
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
  const missingRef = useRef<HTMLDivElement | null>(null); // même rôle si l'image manque
  const menuRef = useRef<HTMLDivElement | null>(null); // mini-menu, mesuré pour se replacer
  const draftRef = useRef<StickerAttrs | null>(null); // copie lisible dans les écouteurs

  // AJOUTÉ : côté vers lequel le mini-menu se rabat quand il sortirait de l'écran.
  // x = true  → le menu s'aligne sur le BORD DROIT du sticker (sinon à gauche).
  // below = true → le menu passe SOUS le sticker (sinon au-dessus).
  const [menuFlip, setMenuFlip] = useState({ x: false, below: false });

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
  // MODIFIÉ : on mesure la BOÎTE DE CONTENU (clientWidth moins les marges internes), parce que
  // l'unité CSS 1cqw — utilisée à l'affichage — vaut aussi 1 % de la boîte de contenu. Avant,
  // les marges internes (3rem) étaient comptées dans la conversion : le sticker ne suivait pas
  // exactement la souris et ne tombait pas au même endroit que sur la page publique.
  const columnWidth = useCallback(() => {
    const dom = editor.view.dom as HTMLElement;
    const style = window.getComputedStyle(dom);
    const padLeft = Number.parseFloat(style.paddingLeft) || 0;
    const padRight = Number.parseFloat(style.paddingRight) || 0;
    const width = dom.clientWidth - padLeft - padRight;
    return width > 0 ? width : 1; // jamais 0 : évite une division par zéro
  }, [editor]);

  // AJOUTÉ : zone où le sticker a le droit d'aller = la FEUILLE D'ÉDITION entière
  // (et non la seule colonne de texte). À défaut de feuille, on prend la fenêtre.
  const dragBounds = useCallback(() => {
    const dom = editor.view.dom as HTMLElement;
    const sheet = dom.closest(".editor-sheet") as HTMLElement | null;
    const rect = sheet?.getBoundingClientRect();
    const left = Math.max(0, rect?.left ?? 0);
    const right = Math.min(window.innerWidth, rect?.right ?? window.innerWidth);
    return { left, right: Math.max(left + 120, right) };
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
      const target = imageRef.current ?? missingRef.current; // image ou repère
      const box = target ? target.getBoundingClientRect() : null;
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
        rect: box,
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
        // MODIFIÉ : le déplacement n'est plus borné à la colonne de texte, mais à la FEUILLE
        // D'ÉDITION (la fenêtre à défaut). Le Memoji peut donc sortir à droite comme à gauche,
        // dans la gouttière, sans jamais quitter la zone où on peut le rattraper.
        let dxPx = event.clientX - drag.pointerX;
        const bounds = dragBounds();
        const margin = 8; // on garde 8 px de respiration de chaque côté
        if (drag.rect) {
          if (drag.rect.left + dxPx < bounds.left + margin) {
            dxPx = bounds.left + margin - drag.rect.left; // butée à gauche
          }
          const maxRight = bounds.right - margin;
          if (drag.rect.right + dxPx > maxRight) {
            dxPx = maxRight - drag.rect.right; // butée à droite (le sticker reste visible)
          }
        }

        // Déplacement : x en % de colonne, y en cqw. normalizeStickerAttrs borne le résultat.
        next = normalizeStickerAttrs({
          ...drag.attrs,
          x: drag.attrs.x + (dxPx / drag.colWidth) * 100,
          y: drag.attrs.y + dyUnits,
        });
      } else if (drag.mode === "resize") {
        // Redimensionnement : la largeur suit la souris ; la hauteur suit le ratio de l'image
        // (le CSS met height:auto), donc le ratio est conservé sans calcul supplémentaire.
        next = normalizeStickerAttrs({ ...drag.attrs, w: drag.attrs.w + dxPercent });
      } else {
        // Rotation : angle autour du centre, ajouté à l'angle de départ
        const angle = (Math.atan2(event.clientY - drag.centerY, event.clientX - drag.centerX) * 180) / Math.PI;
        let rotation = drag.attrs.r + (angle - drag.startAngle);
        // AJOUTÉ : Maj maintenu = rotation par pas de 15° (et non au degré près).
        if (event.shiftKey) rotation = Math.round(rotation / ROTATION_STEP) * ROTATION_STEP;
        next = normalizeStickerAttrs({ ...drag.attrs, r: rotation });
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
  }, [dragBounds, updateAttributes]);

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

  // AJOUTÉ : rotation par bouton (pas de 15°). wrapAngle fait le tour complet : après -180°, on
  // repart à +165° au lieu de se figer sur la borne. Une seule écriture = un seul Ctrl+Z.
  const rotateBy = useCallback(
    (delta: number) => updateAttributes({ r: wrapAngle(attrs.r + delta) }),
    [attrs.r, updateAttributes]
  );

  // AJOUTÉ : le mini-menu se replace tout seul quand il sortirait de la fenêtre.
  // On mesure les DEUX côtés (le sticker et le menu), pas la position actuelle du menu :
  // le résultat ne dépend donc pas du placement déjà appliqué, et il n'oscille pas.
  const updateMenuPlacement = useCallback(() => {
    const menu = menuRef.current;
    const target = imageRef.current ?? missingRef.current;
    if (!menu || !target) return;
    const menuRect = menu.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const margin = 8;
    // Basculer à gauche si le menu dépasserait le bord droit de l'écran.
    const flipX = box.right + menuRect.width > window.innerWidth - margin;
    // Passer en dessous s'il n'y a pas la place au-dessus (30 px = place de la poignée).
    const below = box.top - menuRect.height - 34 < margin;
    setMenuFlip((previous) =>
      previous.x === flipX && previous.below === below ? previous : { x: flipX, below }
    );
  }, []);

  // Mesure après chaque changement utile, et au défilement (le sticker peut s'approcher du haut).
  useEffect(() => {
    if (!selected) return; // hors sélection : aucune mesure, le placement par défaut s'applique
    const frame = requestAnimationFrame(updateMenuPlacement);
    window.addEventListener("scroll", updateMenuPlacement, true);
    window.addEventListener("resize", updateMenuPlacement);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", updateMenuPlacement, true);
      window.removeEventListener("resize", updateMenuPlacement);
    };
  }, [selected, shown.r, shown.w, shown.x, shown.y, updateMenuPlacement]);

  // Le repli ne concerne QUE le sticker sélectionné : hors sélection, on repart du placement par
  // défaut sans réécrire l'état (pas de setState dans un effet).
  const flip = selected ? menuFlip : { x: false, below: false };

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
      // AJOUTÉ : même marqueur que dans le HTML public (lib/sticker-attributes.ts) : le Memoji
      // sort de la colonne de texte et se cache sous le seuil de la grille.
      data-gutter={shown.x + shown.w > 100.5 ? "1" : undefined}
    >
      {broken || invalidUrl ? (
        // Image absente du bucket (ou URL incomplète) : on GARDE le nœud et on montre un repère
        // pointillé. (On ne supprime jamais un sticker : l'image peut revenir.)
        <div ref={missingRef} className="sticker-missing" role="img" aria-label="Memoji introuvable">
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

          {/* Mini-menu flottant du sticker sélectionné.
              MODIFIÉ : il porte des classes de repli (is-flipped-x / is-below) calculées plus
              haut, pour ne jamais dépasser de l'écran quand le sticker est près d'un bord. */}
          <div
            ref={menuRef}
            className={`sticker-menu${flip.x ? " is-flipped-x" : ""}${flip.below ? " is-below" : ""}`}
            contentEditable={false}
          >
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
            {/* AJOUTÉ : les trois commandes de rotation (le geste à la poignée reste disponible). */}
            <button type="button" onClick={() => rotateBy(-ROTATION_STEP)} title="Pivoter de 15° vers la gauche">
              ↺ -15°
            </button>
            <button type="button" onClick={() => rotateBy(ROTATION_STEP)} title="Pivoter de 15° vers la droite">
              ↻ +15°
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ r: 0 })}
              disabled={attrs.r === 0}
              title={attrs.r === 0 ? "Le Memoji est déjà droit" : `Remettre droit (actuellement ${attrs.r}°)`}
            >
              Rotation 0°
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
