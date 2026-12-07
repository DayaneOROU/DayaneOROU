"use client";

// AJOUTÉ : tout le fichier. Le petit menu « Largeur / Position » d'un bloc de l'article.
//
// Principe : UN SEUL menu pour tous les blocs. On ne touche donc à aucune NodeView existante
// (Capture, Encart, Verdict…) : leurs boutons et leurs contrôles restent intacts, et le menu
// s'ouvre simplement quand on clique dans un bloc soumis à la grille.
//
// Le bloc cliqué est retrouvé à partir de la position du clic (posAtCoords) puis remonté au
// premier niveau du document : c'est ce nœud-là (un enfant direct de la racine) qui est réglé.
import { useCallback, useEffect, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { BLOCK_GRID, effectiveGrid, gridColumnStart, gridRuleFor, type BlockPos, type BlockSpan } from "@/lib/block-spans";
import "@/components/tiptap-ui/grid-menu/grid-menu.scss";

// Ce qu'on retient du bloc cliqué
type Target = {
  pos: number; // position du bloc dans le document (pour setNodeMarkup)
  name: string; // nom du type de nœud
  span: BlockSpan; // largeur effective actuelle
  place: BlockPos; // position effective actuelle
  blockedStarts: number[]; // colonnes de départ déjà occupées par un voisin de la même rangée
  rect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
};

// Un clic dans un Memoji (ou sur ses outils) ferme ce menu : le Memoji a ses propres contrôles.
const MEMOJI_ZONE = ".sticker-anchor, .sticker-menu, .sticker-handle";
// Les contrôles EXISTANTS d'un bloc : on ne les court-circuite jamais.
// (Attention : PAS de [contenteditable='false'] ici — ProseMirror marque ainsi tout bloc
//  « atome » — Capture, Vidéo, Galerie… — et le menu ne s'ouvrirait alors jamais sur eux.)
const EXISTING_CONTROLS =
  "button, input, textarea, select, a, [role='button'], [role='menu'], [role='dialog'], .grid-menu, .sticker-menu";

export function GridMenu({ editor }: { editor: Editor | null }) {
  const [target, setTarget] = useState<Target | null>(null);
  const targetRef = useRef<Target | null>(null); // même valeur, lisible dans les écouteurs
  const panelRef = useRef<HTMLDivElement | null>(null);
  // Repli du panneau quand il sortirait de l'écran (même principe que le menu des Memoji)
  const [flip, setFlip] = useState({ x: false, below: false });

  // Garde la copie lisible à jour (les écouteurs natifs ne voient pas l'état React)
  const remember = useCallback((next: Target | null) => {
    targetRef.current = next;
    setTarget(next);
  }, []);

  // --- Lecture d'un bloc à une position du document -----------------------------------------
  const readTarget = useCallback(
    (blockPos: number): Target | null => {
      const view = editor?.view;
      if (!view) return null;
      const node = view.state.doc.nodeAt(blockPos);
      if (!node) return null;
      const rule = gridRuleFor(node.type.name);
      if (!rule) return null; // type non soumis à la grille (Memoji, image simple…)
      const effective = effectiveGrid(node.type.name, node.attrs as Record<string, unknown>);
      if (!effective) return null;

      const dom = view.nodeDOM(blockPos) as HTMLElement | null;
      if (!dom || typeof dom.getBoundingClientRect !== "function") return null;
      const box = dom.getBoundingClientRect();

      // --- Quelles places de la rangée sont déjà prises ? -------------------------------------
      // On compare les positions verticales des blocs voisins : un chevauchement = même rangée.
      // On note la colonne de DÉPART de chacun : c'est elle qui va être grisée dans le menu
      // (les autres places restent choisissables, pour pouvoir échanger deux blocs de côté).
      const blockedStarts: number[] = [];
      const previous = view.state.doc.childBefore(blockPos);
      const next = view.state.doc.childAfter(blockPos + node.nodeSize);
      const neighbourOffsets = [previous?.offset, next?.offset].filter(
        (offset): offset is number => typeof offset === "number"
      );
      for (const offset of neighbourOffsets) {
        const neighbourDom = view.nodeDOM(offset) as HTMLElement | null;
        if (!neighbourDom || typeof neighbourDom.getBoundingClientRect !== "function") continue;
        const other = neighbourDom.getBoundingClientRect();
        const sameRow = other.top < box.bottom - 2 && other.bottom > box.top + 2;
        if (!sameRow) continue;
        const start = Number.parseInt(getComputedStyle(neighbourDom).gridColumnStart, 10);
        if (Number.isFinite(start)) blockedStarts.push(start);
      }

      return {
        pos: blockPos,
        name: node.type.name,
        span: effective.span,
        place: effective.pos,
        blockedStarts,
        rect: {
          left: box.left,
          top: box.top,
          right: box.right,
          bottom: box.bottom,
          width: box.width,
          height: box.height,
        },
      };
    },
    [editor]
  );

  // --- Retrouver la position du bloc de premier niveau à partir de l'élément cliqué -------
  // On part du DOM (et non du point cliqué) : un bloc sans texte (Capture, Vidéo, Galerie…)
  // ne donne aucune position de texte fiable, alors que son élément, lui, est toujours là.
  const blockPosFromDom = useCallback(
    (element: HTMLElement): number | null => {
      const view = editor?.view;
      if (!view) return null;
      const root = view.dom as HTMLElement;
      // 1. On remonte jusqu'à l'enfant DIRECT de la racine ProseMirror : c'est le bloc.
      let current: HTMLElement | null = element;
      while (current && current.parentElement !== root) {
        current = current.parentElement;
      }
      if (!current) return null; // le clic n'était pas dans un bloc

      const doc = view.state.doc;
      // 2. Position présumée, via le DOM. posAtDOM peut tomber juste avant ou juste après
      //    le bloc (atomes) : on vérifie donc plusieurs candidats et on ne garde que celui dont
      //    le nœud rendu est BIEN l'élément cliqué (comparaison d'identité DOM).
      const candidates: number[] = [];
      try {
        const inside = view.posAtDOM(current, 0);
        const $inside = doc.resolve(inside);
        if ($inside.depth >= 1) candidates.push($inside.before(1));
        candidates.push(inside, inside - 1, inside + 1);
      } catch {
        // posAtDOM refuse certains éléments décoratifs : le parcours ci-dessous prend le relais.
      }
      for (const pos of candidates) {
        if (pos < 0 || pos > doc.content.size) continue;
        if (!doc.nodeAt(pos)) continue;
        if (view.nodeDOM(pos) === current) return pos;
      }

      // 3. Dernier recours, exact : parcours des blocs de premier niveau (ils sont peu nombreux).
      let pos = 0;
      for (let index = 0; index < doc.childCount; index += 1) {
        if (view.nodeDOM(pos) === current) return pos;
        pos += doc.child(index).nodeSize;
      }
      return null;
    },
    [editor]
  );

  // --- Clic dans l'éditeur : ouvre le menu sur le bloc cliqué --------------------------------
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom as HTMLElement;

    const onClick = (event: MouseEvent) => {
      const element = event.target as HTMLElement | null;
      if (!element) return;
      // 1. Clic dans un Memoji : on referme et on laisse faire ses propres outils.
      if (element.closest(MEMOJI_ZONE)) {
        remember(null);
        return;
      }
      // 2. Clic sur un contrôle EXISTANT d'un bloc (bouton, champ, menu) : on ne touche à rien,
      //    et on ne referme même pas le panneau (l'auteur enchaîne souvent plusieurs réglages).
      if (element.closest(EXISTING_CONTROLS)) {
        return;
      }

      // 3. Le bloc de premier niveau : d'abord par le DOM, sinon par les coordonnées du clic.
      let blockPos = blockPosFromDom(element);
      if (blockPos === null) {
        const coords = editor.view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (coords) {
          const $pos = editor.state.doc.resolve(coords.pos);
          if ($pos.depth >= 1) blockPos = $pos.before(1);
        }
      }
      remember(blockPos === null ? null : readTarget(blockPos));
    };

    dom.addEventListener("click", onClick);
    return () => dom.removeEventListener("click", onClick);
  }, [blockPosFromDom, editor, readTarget, remember]);

  // --- Le bloc change sous nos pieds (frappe, suppression) : on suit ou on referme -----------
  useEffect(() => {
    if (!editor) return;
    const refresh = () => {
      const current = targetRef.current;
      if (!current) return;
      const node = editor.state.doc.nodeAt(current.pos);
      if (!node || node.type.name !== current.name) {
        remember(null); // le bloc a disparu ou changé de type
        return;
      }
      remember(readTarget(current.pos));
    };
    editor.on("update", refresh);
    return () => {
      editor.off("update", refresh);
    };
  }, [editor, readTarget, remember]);

  // --- Fermeture : Échap, ou clic ailleurs ---------------------------------------------------
  useEffect(() => {
    if (!target) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") remember(null);
    };
    const onDown = (event: MouseEvent) => {
      const element = event.target as HTMLElement | null;
      if (panelRef.current?.contains(element as Node)) return; // clic DANS le panneau
      if (editor?.view.dom.contains(element as Node)) return; // clic dans l'éditeur : géré plus haut
      remember(null); // clic ailleurs (colonne Memoji, barre d'outils…)
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onDown);
    };
  }, [editor, target, remember]);

  // --- Repli automatique du panneau (jamais hors écran) -------------------------------------
  useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const box = panel.getBoundingClientRect();
      // À gauche si le panneau dépasse à droite ; en dessous s'il n'y a pas la place au-dessus.
      const x = target.rect.left + box.width > window.innerWidth - 8;
      const below = target.rect.top - box.height - 12 < 8;
      setFlip((previous) => (previous.x === x && previous.below === below ? previous : { x, below }));
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  // --- Application d'un réglage --------------------------------------------------------------
  const apply = useCallback(
    (change: { span?: BlockSpan; pos?: BlockPos }) => {
      if (!editor) return;
      const current = targetRef.current;
      if (!current) return;
      const node = editor.state.doc.nodeAt(current.pos);
      if (!node || node.type.name !== current.name) return;

      const patch: Record<string, unknown> = { ...change };
      // Une position n'a de sens qu'avec une largeur : les règles CSS de position s'appuient sur
      // data-span. On enregistre donc AUSSI la largeur effective quand on choisit une position
      // (par exemple data-span="2" pour un paragraphe, qui est déjà sa largeur par défaut).
      if (change.pos !== undefined && change.span === undefined) {
        patch.span = current.span;
      }

      // Un seul pas d'historique : Ctrl+Z annule le réglage d'un coup.
      editor.view.dispatch(
        editor.state.tr.setNodeMarkup(current.pos, undefined, { ...node.attrs, ...patch })
      );
      // On relit le bloc : les boutons actifs et la position du panneau suivent immédiatement.
      remember(readTarget(current.pos));
    },
    [editor, readTarget, remember]
  );

  if (!target) return null;

  const rule = BLOCK_GRID[target.name];
  if (!rule) return null;

  // Placement : juste au-dessus du bloc, ou juste en dessous s'il n'y a pas la place.
  const style: React.CSSProperties = {
    position: "fixed",
    left: Math.max(8, Math.min(target.rect.left, window.innerWidth - 252 - 8)),
    top: flip.below ? target.rect.bottom + 10 : undefined,
    bottom: flip.below ? undefined : Math.max(8, window.innerHeight - target.rect.top + 10),
  };

  return (
    <div
      ref={panelRef}
      className={`grid-menu${flip.x ? " is-flipped-x" : ""}${flip.below ? " is-below" : ""}`}
      style={style}
      // Le panneau ne vole ni le focus ni la sélection de l'éditeur
      onMouseDown={(event) => event.preventDefault()}
      contentEditable={false}
      role="menu"
      aria-label={`Largeur et position du bloc : ${rule.label}`}
    >
      <div className="grid-menu-group">
        <span className="grid-menu-label">Largeur</span>
        <div className="grid-menu-buttons">
          {([1, 2, 3] as BlockSpan[]).map((span) => {
            const allowed = rule.allowed.includes(span);
            return (
              <button
                key={span}
                type="button"
                disabled={!allowed}
                aria-pressed={target.span === span}
                title={
                  allowed
                    ? `${span} colonne${span > 1 ? "s" : ""} sur 3`
                    : `Ce bloc ne peut pas faire ${span} colonne${span > 1 ? "s" : ""}`
                }
                onClick={() => apply({ span })}
              >
                {span}/3
              </button>
            );
          })}
        </div>
      </div>

      {/* « Position » n'a aucun sens sur un bloc de 3 colonnes : il occupe toute la largeur. */}
      {target.span < 3 && (
        <div className="grid-menu-group">
          <span className="grid-menu-label">Position</span>
          <div className="grid-menu-buttons">
            {(["left", "center", "right"] as BlockPos[]).map((place) => {
              // Une place est grisée seulement si un voisin de la MÊME rangée l'occupe déjà
              // (même colonne de départ). Les deux autres restent cliquables : on peut donc
              // échanger deux blocs de côté sans supprimer quoi que ce soit.
              const start = gridColumnStart(target.span, place);
              const taken = start !== null && target.blockedStarts.includes(start);
              return (
                <button
                  key={place}
                  type="button"
                  disabled={taken}
                  aria-pressed={target.place === place}
                  title={
                    taken
                      ? "Cette place est déjà occupée dans la rangée"
                      : place === "left"
                        ? "Colonne de gauche"
                        : place === "center"
                          ? "Centré dans la grille"
                          : "Colonne de droite"
                  }
                  onClick={() => apply({ pos: place })}
                >
                  {place === "left" ? "Gauche" : place === "center" ? "Centre" : "Droite"}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
