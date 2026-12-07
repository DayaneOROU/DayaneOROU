"use client";

// AJOUTÉ (phase 3) : le choix VISUEL d'une disposition de rangée.
//
// Un seul composant, utilisé à deux endroits :
//   - le menu « + Insérer » (entrée « Rangée ») ;
//   - le menu flottant de la rangée (changer de disposition).
// Chaque bouton montre un mini-schéma : les barres sont proportionnelles aux unités (sur 6),
// donc une colonne seule de 4 unités laisse visiblement un vide à droite.
import { ROW_LAYOUTS, ROW_UNITS } from "@/lib/row-layouts";
import "@/components/tiptap-ui/row-layout-picker/row-layout-picker.scss";

export interface RowLayoutListProps {
  /** Appelé avec les unités choisies, par exemple [3, 3]. */
  onPick: (spans: number[]) => void;
  /** Identifiant de la disposition à marquer comme active ("3-3", "2", …). */
  activeId?: string;
  /** Désactive tous les boutons (par exemple pendant une écriture dans le document). */
  disabled?: boolean;
}

/** Une barre du mini-schéma : sa largeur est sa part des 6 unités. */
function LayoutBars({ spans }: { spans: number[] }) {
  return (
    <span className="row-layout-bars" aria-hidden="true">
      {spans.map((span, index) => (
        <span
          key={index} // l'ordre des colonnes est stable : l'index suffit
          className="row-layout-bar"
          // largeur = unités / 6 : le vide restant montre qu'il manque des unités
          style={{ width: `calc(${(span / ROW_UNITS) * 100}% - 2px)` }}
        />
      ))}
    </span>
  );
}

export function RowLayoutList({ onPick, activeId, disabled = false }: RowLayoutListProps) {
  return (
    <div className="row-layout-list" role="group" aria-label="Disposition de la rangée">
      {ROW_LAYOUTS.map((layout) => {
        // L'identifiant vient des unités : "3-3", "2-4", "4", … (aucun état à maintenir)
        const id = layout.spans.join("-");
        const isActive = activeId === id; // souligne la disposition déjà en place

        return (
          <button
            key={layout.id}
            type="button"
            className="row-layout-option"
            data-active-state={isActive ? "on" : "off"} // même convention que les boutons d'alignement
            aria-pressed={isActive}
            aria-label={layout.label}
            title={layout.label}
            disabled={disabled}
            onClick={() => onPick(layout.spans)}
          >
            <LayoutBars spans={layout.spans} />
            <span className="row-layout-label">{layout.spans.join(" + ")}</span>
          </button>
        );
      })}
    </div>
  );
}

export default RowLayoutList;
