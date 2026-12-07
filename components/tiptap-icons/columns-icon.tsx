import { memo } from "react"

// AJOUTÉ (phase 6) : l'icône du bouton « Rangée » — deux colonnes séparées par une gouttière.
// Un trait en pointillé à gauche et un plein à droite évoquent la grille de 6 unités.
type SvgProps = React.ComponentPropsWithoutRef<"svg">

export const ColumnsIcon = memo(({ className, ...props }: SvgProps) => {
  return (
    <svg
      width="24"
      height="24"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {/* colonne de gauche */}
      <rect x="3" y="4" width="7.5" height="16" rx="1.5" />
      {/* colonne de droite */}
      <rect x="13.5" y="4" width="7.5" height="16" rx="1.5" />
    </svg>
  )
})

ColumnsIcon.displayName = "ColumnsIcon"
