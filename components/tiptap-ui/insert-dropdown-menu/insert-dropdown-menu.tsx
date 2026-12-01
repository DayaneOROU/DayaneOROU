"use client"

// MODIFIÉ : « Capture » et « Image avec légende » ouvrent le sélecteur de fichiers et envoient l'image
// vers Supabase (plus d'URL à saisir). Le reste du menu est inchangé.
import { forwardRef, useCallback, useRef, useState } from "react" // AJOUTÉ : useRef
import type { Editor } from "@tiptap/react"

// --- Icônes et hooks ---
import { ChevronDownIcon } from "@/components/tiptap-icons/chevron-down-icon"
import { useTiptapEditor } from "@/hooks/use-tiptap-editor"

// --- Primitives d'interface ---
import type { ButtonProps } from "@/components/tiptap-ui-primitive/button"
import { Button } from "@/components/tiptap-ui-primitive/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
} from "@/components/tiptap-ui-primitive/dropdown-menu"

import "@tiptap/extension-table" // charge les types des commandes de tableau (insertTable, addRowAfter…)
import { insertImageBlock, type ImageBlockKind } from "@/lib/insert-image-block" // AJOUTÉ : envoi + insertion du bloc

// Règle de sécurité pour les URL saisies (encore utilisée par les Boutons code / démo)
const isSafeUrl = (value: string) => /^(https?:\/\/|\/)/i.test(value)

export interface InsertDropdownMenuProps extends Omit<ButtonProps, "type"> {
  editor?: Editor | null // éditeur optionnel : sinon celui du contexte
  modal?: boolean // menu modal ou non
}

export const InsertDropdownMenu = forwardRef<
  HTMLButtonElement,
  InsertDropdownMenuProps
>(({ editor: providedEditor, modal = true, ...buttonProps }, ref) => {
  const { editor } = useTiptapEditor(providedEditor) // l'éditeur actif
  const [isOpen, setIsOpen] = useState<boolean>(false) // menu ouvert ou fermé
  const [isUploading, setIsUploading] = useState<boolean>(false) // AJOUTÉ : un envoi est en cours
  const fileInputRef = useRef<HTMLInputElement>(null) // AJOUTÉ : le champ de fichier caché
  const pendingKind = useRef<ImageBlockKind>("captionedImage") // AJOUTÉ : quel bloc créer après le choix du fichier

  // AJOUTÉ : mémorise le type de bloc voulu, puis ouvre le sélecteur de fichiers
  const pickImage = useCallback((kind: ImageBlockKind) => {
    pendingKind.current = kind
    fileInputRef.current?.click() // déclenche le sélecteur de fichiers du navigateur
  }, [])

  // AJOUTÉ : appelé quand l'utilisateur a choisi un fichier
  const handleFileChosen = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0] // le fichier choisi (undefined si annulé)
      e.target.value = "" // réinitialise le champ : on pourra rechoisir le même fichier
      if (!file || !editor) return

      const kind = pendingKind.current

      // Question facultative, PROVISOIRE (elle disparaîtra quand le bloc aura son champ modifiable).
      // Annuler équivaut à laisser vide : l'image est quand même insérée.
      let caption = ""
      let url = ""
      if (kind === "captionedImage") {
        caption = window.prompt("Légende manuscrite (facultatif) :", "")?.trim() ?? ""
      } else {
        url = window.prompt("Adresse affichée dans la barre (facultatif) :", "")?.trim() ?? ""
      }

      setIsUploading(true) // le bouton affiche « Envoi… »
      const error = await insertImageBlock(editor, file, kind, { caption, url })
      setIsUploading(false)
      if (error) window.alert(error) // message clair : format refusé, trop lourd, session expirée…
    },
    [editor]
  )

  // MODIFIÉ : ne demande plus d'URL : ouvre le sélecteur de fichiers
  const insertBrowserShot = useCallback(() => pickImage("browserShot"), [pickImage])

  // MODIFIÉ : idem pour l'Image avec légende
  const insertCaptionedImage = useCallback(() => pickImage("captionedImage"), [pickImage])

  // INCHANGÉ : insère les boutons « Voir le code » / « Voir la démo » (chaque URL est facultative)
  const insertProjectLinks = useCallback(() => {
    if (!editor) return

    // null = « Annuler » : on abandonne tout. Une chaîne vide = « pas de ce bouton ».
    const codeRaw = window.prompt("Lien « Voir le code » (laisser vide = pas de bouton) :", "")
    if (codeRaw === null) return
    const demoRaw = window.prompt("Lien « Voir la démo » (laisser vide = pas de bouton) :", "")
    if (demoRaw === null) return

    const codeUrl = codeRaw.trim()
    const demoUrl = demoRaw.trim()

    if (!codeUrl && !demoUrl) return // aucun lien : rien à insérer

    if ((codeUrl && !isSafeUrl(codeUrl)) || (demoUrl && !isSafeUrl(demoUrl))) {
      window.alert("URL refusée : elle doit commencer par https:// ou /")
      return
    }

    editor
      .chain()
      .focus()
      .insertContent([
        { type: "projectLinks", attrs: { codeUrl: codeUrl || null, demoUrl: demoUrl || null } },
        { type: "paragraph" },
      ])
      .run()
  }, [editor])

  // INCHANGÉ : transforme le paragraphe courant en note (et inversement si on y est déjà)
  const toggleMarginNote = useCallback(() => {
    if (!editor) return
    editor.chain().focus().toggleNode("marginNote", "paragraph").run()
  }, [editor])

  // INCHANGÉ : insère le trait horizontal du template, que le CSS dessine en vague
  const insertSeparator = useCallback(() => {
    if (!editor) return
    editor.chain().focus().setHorizontalRule().run()
  }, [editor])

  // INCHANGÉ : insère un tableau de 3 lignes x 3 colonnes, la première ligne étant l'en-tête
  const insertTable = useCallback(() => {
    if (!editor) return
    editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
  }, [editor])

  // INCHANGÉ : transforme le paragraphe courant en terminal (et inversement si on y est déjà)
  const toggleTerminal = useCallback(() => {
    if (!editor) return
    editor.chain().focus().toggleNode("terminalBlock", "paragraph").run()
  }, [editor])

  if (!editor) return null // rien à afficher tant que l'éditeur n'est pas prêt

  // INCHANGÉ : les 5 actions de tableau, grisées hors d'un tableau
  const tableActions = [
    { label: "Tableau : + ligne", can: () => editor.can().addRowAfter(), run: () => editor.chain().focus().addRowAfter().run() },
    { label: "Tableau : + colonne", can: () => editor.can().addColumnAfter(), run: () => editor.chain().focus().addColumnAfter().run() },
    { label: "Tableau : − ligne", can: () => editor.can().deleteRow(), run: () => editor.chain().focus().deleteRow().run() },
    { label: "Tableau : − colonne", can: () => editor.can().deleteColumn(), run: () => editor.chain().focus().deleteColumn().run() },
    { label: "Tableau : supprimer", can: () => editor.can().deleteTable(), run: () => editor.chain().focus().deleteTable().run() },
  ]

  return (
    // MODIFIÉ : un fragment, pour mettre le champ de fichier caché À CÔTÉ du menu
    // (s'il était dans le menu, il serait détruit à la fermeture, avant que le fichier soit choisi)
    <>
      <DropdownMenu modal={modal} open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            role="button"
            tabIndex={-1}
            aria-label="Insérer un bloc"
            tooltip="Insérer un bloc"
            {...buttonProps}
            disabled={isUploading || buttonProps.disabled} // AJOUTÉ : bloqué pendant un envoi
            ref={ref}
          >
            {/* MODIFIÉ : le libellé indique l'envoi en cours */}
            <span className="tiptap-button-text">{isUploading ? "Envoi…" : "+ Insérer"}</span>
            <ChevronDownIcon className="tiptap-button-dropdown-small" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertBrowserShot}>
                <span className="tiptap-button-text">Capture</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertCaptionedImage}>
                <span className="tiptap-button-text">Image avec légende</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertProjectLinks}>
                <span className="tiptap-button-text">Boutons code / démo</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={toggleMarginNote}>
                <span className="tiptap-button-text">Note en marge</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertSeparator}>
                <span className="tiptap-button-text">Séparateur</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertTable}>
                <span className="tiptap-button-text">Tableau</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={toggleTerminal}>
                <span className="tiptap-button-text">Bloc terminal</span>
              </Button>
            </DropdownMenuItem>
            {tableActions.map((action) => (
              <DropdownMenuItem key={action.label} asChild>
                <Button type="button" variant="ghost" disabled={!action.can()} onClick={action.run}>
                  <span className="tiptap-button-text">{action.label}</span>
                </Button>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* AJOUTÉ : le champ de fichier, invisible. Seuls les 4 formats acceptés par le bucket sont proposés */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handleFileChosen}
        style={{ display: "none" }}
        tabIndex={-1}
        aria-hidden="true"
      />
    </>
  )
})

InsertDropdownMenu.displayName = "InsertDropdownMenu"

export default InsertDropdownMenu