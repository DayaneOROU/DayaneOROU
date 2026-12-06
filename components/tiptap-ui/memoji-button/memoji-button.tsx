"use client"

// AJOUTÉ : tout le fichier. Bouton « Memoji » de la barre d'outils de l'éditeur.
// Il n'insère rien lui-même : il ouvre le tiroir (MemojiDrawer), qui choisit et insère.
import { Button } from "@/components/tiptap-ui-primitive/button"
import { SmileIcon } from "@/components/tiptap-icons/smile-icon"

export type MemojiButtonProps = {
  onClick: () => void // ouvre / ferme le tiroir
  isOpen: boolean // tiroir actuellement ouvert (état visuel du bouton)
}

export function MemojiButton({ onClick, isOpen }: MemojiButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      data-active-state={isOpen ? "on" : "off"} // le style « enfoncé » du template
      aria-label="Memoji"
      aria-pressed={isOpen}
      aria-expanded={isOpen}
      title="Insérer un Memoji"
      onClick={onClick}
    >
      <SmileIcon className="tiptap-button-icon" />
      <span className="tiptap-button-text">Memoji</span>
    </Button>
  )
}

export default MemojiButton
