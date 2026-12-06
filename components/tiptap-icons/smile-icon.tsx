import { memo } from "react"

// AJOUTÉ : icône « visage souriant » pour le bouton Memoji de la barre d'outils.
// Même forme que les autres icônes du template (fill="currentColor", 24 × 24).
type SvgProps = React.ComponentPropsWithoutRef<"svg">

export const SmileIcon = memo(({ className, ...props }: SvgProps) => {
  return (
    <svg
      width="24"
      height="24"
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      {/* le visage */}
      <circle cx="12" cy="12" r="9.2" />
      {/* les deux yeux */}
      <path d="M9 10.2h.01M15 10.2h.01" strokeWidth="2.4" />
      {/* le sourire */}
      <path d="M8.4 14.4c.9 1.3 2.2 2 3.6 2s2.7-.7 3.6-2" />
    </svg>
  )
})

SmileIcon.displayName = "SmileIcon"
