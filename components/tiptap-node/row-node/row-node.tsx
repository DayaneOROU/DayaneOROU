"use client";

// AJOUTÉ (phase 3) : la vue éditeur d'une rangée et son petit menu flottant.
//
// Le menu ne s'ouvre qu'au clic sur le bouton discret posé en haut à gauche de la rangée
// (visible au survol). Il propose trois choses, dans cet ordre :
//   1. changer de disposition — les mêmes mini-schémas que le menu « + Insérer » ;
//   2. changer l'alignement — mêmes boutons que ceux de la barre d'outils (icônes + infobulle),
//      grisés quand la rangée remplit déjà les 6 unités (l'alignement n'aurait aucun effet) ;
//   3. supprimer la rangée entière — la seule façon de retirer une colonne unique.
//
// Aucune fenêtre native (window.prompt / window.alert) : tout se passe dans l'interface.
import { useCallback, useEffect, useRef, useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AlignLeftIcon } from "@/components/tiptap-icons/align-left-icon";
import { AlignCenterIcon } from "@/components/tiptap-icons/align-center-icon";
import { AlignRightIcon } from "@/components/tiptap-icons/align-right-icon";
import { TrashIcon } from "@/components/tiptap-icons/trash-icon";
import { RowLayoutList } from "@/components/tiptap-ui/row-layout-picker/row-layout-picker";
import { ROW_UNITS, normalizeAlign, normalizeSpan } from "@/lib/row-layouts";
import "@/components/tiptap-node/row-node/row-node.scss";

// Les trois alignements, avec l'icône déjà utilisée par la barre d'outils pour chacun.
const ALIGN_CHOICES = [
  { value: "left" as const, label: "Aligner à gauche", Icon: AlignLeftIcon },
  { value: "center" as const, label: "Centrer", Icon: AlignCenterIcon },
  { value: "right" as const, label: "Aligner à droite", Icon: AlignRightIcon },
];

export function RowView({ node, editor, getPos, updateAttributes, deleteNode, selected }: NodeViewProps) {
  // Panneau ouvert ou fermé (état purement local : rien n'est enregistré dans le document).
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null); // la zone du bouton + panneau

  // Un clic en dehors du panneau, ou la touche Échap, referment le menu.
  useEffect(() => {
    if (!open) return; // rien à écouter quand le menu est fermé

    const onPointerDown = (event: MouseEvent) => {
      if (!anchorRef.current) return;
      if (!anchorRef.current.contains(event.target as Node)) setOpen(false); // clic ailleurs
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false); // Échap referme, sans rien modifier
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Les réglages lus dans le document, toujours ramenés dans les valeurs autorisées.
  const align = normalizeAlign(node.attrs.align);

  // Somme des unités : c'est elle qui dit si l'alignement peut avoir un effet.
  let units = 0;
  node.forEach((column) => {
    units += normalizeSpan(column.attrs.span);
  });
  const canAlign = units < ROW_UNITS; // sous 6 unités seulement

  // L'identifiant de la disposition en place ("3-3", "4", …) : il souligne le bon schéma.
  const spans: number[] = [];
  node.forEach((column) => spans.push(normalizeSpan(column.attrs.span)));
  const activeLayoutId = spans.join("-");

  // Position absolue de la rangée dans le document (nécessaire aux commandes qui la transforment).
  const rowPos: number | null = typeof getPos === "function" ? getPos() ?? null : null;

  // Change la disposition : on place d'abord le curseur dans la rangée (les commandes s'appuient
  // sur la sélection), puis la commande conserve tout le contenu existant.
  const applyLayout = useCallback(
    (next: number[]) => {
      if (rowPos === null) return;
      // +2 : à l'intérieur de la 1re colonne, dans son premier bloc (jamais dans le vide).
      editor.chain().focus(rowPos + 2).setRowLayout(next).run();
      setOpen(false); // le panneau se referme : on voit tout de suite le résultat
    },
    [editor, rowPos]
  );

  // Change l'alignement : un simple attribut, donc updateAttributes suffit (un seul Ctrl+Z).
  const applyAlign = useCallback(
    (next: "left" | "center" | "right") => {
      updateAttributes({ align: next });
    },
    [updateAttributes]
  );

  return (
    // data-row / data-align : exactement les attributs de la page publique, pour les mêmes
    // sélecteurs CSS. La classe row-wrap ne sert qu'à positionner le menu.
    <NodeViewWrapper
      data-row=""
      data-align={align}
      className={`row-wrap${selected ? " is-selected" : ""}`}
    >
      {/* contentEditable=false : le menu n'est pas du contenu, il ne sera jamais enregistré. */}
      <div className="row-menu-anchor" contentEditable={false} ref={anchorRef}>
        <button
          type="button"
          className="row-menu-trigger"
          data-open={open ? "true" : "false"}
          aria-label="Réglages de la rangée"
          aria-expanded={open}
          title="Réglages de la rangée"
          onClick={() => setOpen((value) => !value)} // ouvrir / fermer le panneau
        >
          ⠿
        </button>

        {open && (
          <div className="row-menu-panel" role="dialog" aria-label="Réglages de la rangée">
            <p className="row-menu-title">Disposition</p>
            {/* Les mêmes mini-schémas que dans le menu « + Insérer ». */}
            <RowLayoutList onPick={applyLayout} activeId={activeLayoutId} />

            <p className="row-menu-title">Alignement</p>
            <div className="row-menu-actions">
              {ALIGN_CHOICES.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  className="row-menu-align"
                  // data-active-state : même convention que les boutons d'alignement de la barre
                  data-active-state={align === value && canAlign ? "on" : "off"}
                  aria-pressed={align === value}
                  aria-label={label}
                  title={canAlign ? label : "Sans effet : la rangée remplit toute la largeur"}
                  disabled={!canAlign}
                  onClick={() => applyAlign(value)}
                >
                  <Icon className="tiptap-button-icon" />
                </button>
              ))}

              {/* Supprimer la rangée entière — y compris quand elle n'a qu'une colonne. */}
              <button
                type="button"
                className="row-menu-align row-menu-delete"
                aria-label="Supprimer la rangée"
                title="Supprimer la rangée"
                onClick={() => {
                  setOpen(false); // on referme avant, sinon le panneau survivrait au nœud
                  deleteNode();
                }}
              >
                <TrashIcon className="tiptap-button-icon" />
              </button>
            </div>

            {/* Explication à voix basse : pourquoi les alignements sont grisés. */}
            {!canAlign && (
              <p className="row-menu-hint">Rangée pleine largeur : l&apos;alignement n&apos;a pas d&apos;effet.</p>
            )}
          </div>
        )}
      </div>

      {/* Le conteneur des colonnes. La grille CSS (6 unités) est sur cette classe, la même que
          dans le HTML public. `data-span` de chaque colonne pilote sa largeur. */}
      <NodeViewContent className="row-columns" />
    </NodeViewWrapper>
  );
}

export default RowView;
