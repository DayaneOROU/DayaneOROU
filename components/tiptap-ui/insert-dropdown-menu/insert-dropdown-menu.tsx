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
import { insertImageBlock, insertGalleryBlock, type ImageBlockKind } from "@/lib/insert-image-block" // AJOUTÉ : envoi + insertion du bloc
import { isInNarrowColumn, blockInsertPos } from "@/components/tiptap-extension/row-extension" // AJOUTÉ (phase 3) : refus dans une colonne de 2 unités ; (phase 7) position d'insertion dans une colonne
import { RowLayoutList } from "@/components/tiptap-ui/row-layout-picker/row-layout-picker" // AJOUTÉ (phase 3) : le choix visuel des dispositions
import type { CalloutVariant } from "@/components/tiptap-extension/callout-extension" // AJOUTÉ : le type des 4 variantes d'encart
import { extractYouTubeId } from "@/lib/youtube" // AJOUTÉ : extraction + validation de l'identifiant YouTube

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
  const pendingGallery = useRef<boolean>(false) // AJOUTÉ : le choix en cours est celui d'une galerie (plusieurs fichiers)
  // AJOUTÉ (phase 3) : message affiché DANS le menu quand une action est refusée (jamais window.alert).
  const [notice, setNotice] = useState<string | null>(null)
  // AJOUTÉ (phase 3) : le sous-menu des dispositions de rangée est-il déplié ?
  const [showRowLayouts, setShowRowLayouts] = useState<boolean>(false)

  // AJOUTÉ (phase 3) : une image, une capture ou une galerie ne tient pas dans 2 unités.
  // On refuse AVANT d'ouvrir le sélecteur de fichiers, avec un message discret dans le menu.
  const refuseInNarrowColumn = useCallback((): boolean => {
    if (!editor) return false // éditeur absent : c'est une autre erreur qui s'affichera
    if (!isInNarrowColumn(editor.state)) return false // hors d'une colonne de 2 unités
    setNotice(
      "Trop étroit : les images, captures et galeries sont refusées dans une colonne de 2 unités. " +
        "Élargis la colonne (3 ou 4 unités) ou change la disposition de la rangée."
    )
    return true // l'appelant s'arrête là
  }, [editor])

  // AJOUTÉ : mémorise le type de bloc voulu, puis ouvre le sélecteur de fichiers
  const pickImage = useCallback((kind: ImageBlockKind) => {
    if (refuseInNarrowColumn()) return // AJOUTÉ (phase 3) : colonne de 2 unités -> refus
    setNotice(null) // un nouveau choix efface l'ancien message
    pendingKind.current = kind
    pendingGallery.current = false
    if (fileInputRef.current) fileInputRef.current.multiple = false // un seul fichier
    fileInputRef.current?.click() // déclenche le sélecteur de fichiers du navigateur
  }, [refuseInNarrowColumn])

  // AJOUTÉ : la Galerie accepte PLUSIEURS fichiers d'un coup (sélection multiple)
  const pickGallery = useCallback(() => {
    if (refuseInNarrowColumn()) return // AJOUTÉ (phase 3) : colonne de 2 unités -> refus
    setNotice(null) // un nouveau choix efface l'ancien message
    pendingGallery.current = true
    if (fileInputRef.current) fileInputRef.current.multiple = true
    fileInputRef.current?.click()
  }, [refuseInNarrowColumn])

  // AJOUTÉ : appelé quand l'utilisateur a choisi un fichier
  const handleFileChosen = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []) // 1 ou plusieurs fichiers (galerie)
      e.target.value = "" // réinitialise le champ : on pourra rechoisir le même fichier
      if (files.length === 0 || !editor) return

      // --- Cas de la Galerie : un envoi par image, puis un seul bloc ---
      if (pendingGallery.current) {
        setIsUploading(true) // le bouton affiche « Envoi… »
        const error = await insertGalleryBlock(editor, files)
        setIsUploading(false)
        if (error) window.alert(error) // format refusé, image trop lourde, session expirée…
        return
      }

      const file = files[0] // les autres blocs ne prennent qu'une image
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

  // AJOUTÉ (phase 3) : insère une rangée à la disposition choisie et place le curseur dedans.
  // La commande vient du nœud « row » (voir row-extension.ts) ; le message d'aide disparaît.
  const insertRow = useCallback(
    (spans: number[]) => {
      if (!editor) return
      editor.chain().focus().insertRow(spans).run() // une seule étape d'historique
      setShowRowLayouts(false) // le sous-menu se referme une fois la rangée posée
      setNotice(null) // aucun message résiduel
    },
    [editor]
  )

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

  // AJOUTÉ : position du début du bloc de premier niveau qui contient le curseur.
  // On insère les nouveaux blocs LÀ (jamais au milieu d'un paragraphe) : c'est toujours valide.
  // MODIFIÉ (phase 7) : la position d'insertion suit le CONTENEUR, pas la racine.
  //   - curseur dans un paragraphe ordinaire -> avant ce paragraphe, à la racine ;
  //   - curseur DANS UNE COLONNE de rangée  -> avant ce paragraphe, DANS la colonne.
  // Avant, on prenait toujours la racine : les blocs atterrissaient avant la rangée, et l'on
  // ne pouvait jamais rien poser dans une colonne. C'est corrigé ici, une fois pour tout le menu.
  const blockStart = useCallback(() => {
    if (!editor) return 0
    return blockInsertPos(editor.state)
  }, [editor])

  // AJOUTÉ : place le curseur dans le PREMIER champ du bloc qu'on vient d'insérer à `pos`.
  // (Plus sûr que de compter les jetons d'ouverture à la main.)
  const focusFirstField = useCallback(
    (pos: number) => {
      if (!editor) return
      let target: number | null = null
      editor.state.doc.nodesBetween(pos, Math.min(editor.state.doc.content.size, pos + 800), (node, nodePos) => {
        if (target !== null) return false // déjà trouvé
        if (node.isTextblock) {
          target = nodePos + 1 // +1 = l'intérieur du champ
          return false
        }
        return true
      })
      if (target !== null) editor.commands.focus(target)
    },
    [editor]
  )

  // AJOUTÉ : insère un bloc « à cases » puis un paragraphe libre en dessous, et place le curseur.
  const insertDataBlock = useCallback(
    (node: Record<string, unknown>) => {
      if (!editor) return
      const pos = blockStart()
      editor
        .chain()
        .focus()
        .insertContentAt(pos, [node, { type: "paragraph" }])
        .run()
      focusFirstField(pos)
    },
    [editor, blockStart, focusFirstField]
  )

  // AJOUTÉ : Chiffres clés — trois cartes, chacune un nombre et son libellé
  const insertKeyFigures = useCallback(() => {
    const card = () => ({ type: "keyFigure", content: [{ type: "kfNum" }, { type: "kfLabel" }] })
    insertDataBlock({ type: "keyFigures", content: [card(), card(), card()] })
  }, [insertDataBlock])

  // AJOUTÉ : Fiche récap — quatre lignes libellé + valeur (la 4e est le statut, en vert)
  const insertRecap = useCallback(() => {
    const item = () => ({ type: "recapItem", content: [{ type: "rcLabel" }, { type: "rcValue" }] })
    insertDataBlock({ type: "recap", content: [item(), item(), item(), item()] })
  }, [insertDataBlock])

  // AJOUTÉ : Chronologie — deux étapes de départ (date en gras + texte)
  const insertTimeline = useCallback(() => {
    const step = () => ({ type: "timelineItem", content: [{ type: "tlDate" }, { type: "tlText" }] })
    insertDataBlock({ type: "timeline", content: [step(), step()] })
  }, [insertDataBlock])

  // AJOUTÉ : Avant / Après — deux cartes ; les libellés sont écrits par le CSS depuis data-kind
  const insertBeforeAfter = useCallback(() => {
    insertDataBlock({
      type: "beforeAfter",
      content: [
        { type: "baCard", attrs: { kind: "before" } },
        { type: "baCard", attrs: { kind: "after" } },
      ],
    })
  }, [insertDataBlock])

  // AJOUTÉ : Verdict — trois colonnes ; leurs titres sont écrits par le CSS
  const insertVerdict = useCallback(() => {
    insertDataBlock({ type: "verdict", content: [{ type: "vcCol" }, { type: "vcCol" }, { type: "vcCol" }] })
  }, [insertDataBlock])

  // AJOUTÉ : insère un Encart (avec un paragraphe vide dedans) puis place le curseur dedans
  const insertCallout = useCallback(
    (variant: CalloutVariant) => {
      if (!editor) return
      const pos = blockStart()
      editor
        .chain()
        .focus()
        .insertContentAt(pos, [
          { type: "callout", attrs: { variant }, content: [{ type: "paragraph" }] },
          { type: "paragraph" }, // un paragraphe libre juste après, pour continuer à écrire
        ])
        .setTextSelection(pos + 2) // curseur dans le premier paragraphe de l'encart
        .run()
    },
    [editor, blockStart]
  )

  // AJOUTÉ : insère un Post-it vide puis place le curseur dedans
  const insertPostIt = useCallback(() => {
    if (!editor) return
    const pos = blockStart()
    editor
      .chain()
      .focus()
      .insertContentAt(pos, [
        { type: "postIt" },
        { type: "paragraph" }, // un paragraphe libre juste après
      ])
      .setTextSelection(pos + 1) // curseur dans le post-it
      .run()
  }, [editor, blockStart])

  // AJOUTÉ : pose ou retire le Badge techno sur la sélection.
  // Sans sélection, on demande la techno et on l'insère déjà badgée.
  const toggleTechBadge = useCallback(() => {
    if (!editor) return
    if (editor.state.selection.empty) {
      const answer = window.prompt("Techno à badger (ex. : React) :", "")
      if (answer === null) return // « Annuler » : rien à faire
      const text = answer.trim()
      if (!text) return // vide : rien à badger
      editor
        .chain()
        .focus()
        .insertContent({ type: "text", text, marks: [{ type: "techBadge" }] })
        .run()
      return
    }
    editor.chain().focus().toggleMark("techBadge").run()
  }, [editor])

  // AJOUTÉ : insère une Vidéo YouTube. On colle une URL : l'identifiant est extrait et
  // validé (11 caractères) avant tout. La base ne reçoit qu'une <figure>, jamais un iframe.
  const insertVideoEmbed = useCallback(() => {
    if (!editor) return
    const answer = window.prompt("URL de la vidéo YouTube :", "")
    if (answer === null) return // « Annuler » : rien à insérer

    const id = extractYouTubeId(answer)
    if (!id) {
      // message clair : ni une URL YouTube, ni un identifiant à 11 caractères
      window.alert(
        "URL YouTube non reconnue. Exemples acceptés :\n" +
          "https://www.youtube.com/watch?v=dQw4w9WgXcQ\n" +
          "https://youtu.be/dQw4w9WgXcQ\n" +
          "ou l'identifiant seul (11 caractères)."
      )
      return
    }

    const pos = blockStart()
    editor
      .chain()
      .focus()
      .insertContentAt(pos, [
        { type: "videoEmbed", attrs: { youtubeId: id } },
        { type: "paragraph" }, // un paragraphe libre juste après
      ])
      .setTextSelection(pos + 1) // curseur dans la légende du bloc
      .run()
  }, [editor, blockStart])

  if (!editor) return null // rien à afficher tant que l'éditeur n'est pas prêt

  // AJOUTÉ : les 4 variantes d'encart, avec leur libellé de menu
  const calloutVariants: { variant: CalloutVariant; label: string }[] = [
    { variant: "info", label: "Encart : Info" },
    { variant: "tip", label: "Encart : Astuce" },
    { variant: "warning", label: "Encart : Attention" },
    { variant: "danger", label: "Encart : Danger" },
  ]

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
              <Button type="button" variant="ghost" onClick={insertVideoEmbed}>
                <span className="tiptap-button-text">Vidéo YouTube</span>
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
            {calloutVariants.map((item) => (
              <DropdownMenuItem key={item.variant} asChild>
                <Button type="button" variant="ghost" onClick={() => insertCallout(item.variant)}>
                  <span className="tiptap-button-text">{item.label}</span>
                </Button>
              </DropdownMenuItem>
            ))}
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertPostIt}>
                <span className="tiptap-button-text">Post-it</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={toggleTechBadge}>
                <span className="tiptap-button-text">Badge techno</span>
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
            {/* AJOUTÉ (phase 3) : la Rangée. Un clic déplie les dispositions — le menu reste
                ouvert (onSelect annulé) pour qu'on puisse choisir un schéma juste en dessous. */}
            <DropdownMenuItem asChild onSelect={(event) => event.preventDefault()}>
              <Button
                type="button"
                variant="ghost"
                aria-expanded={showRowLayouts}
                data-active-state={showRowLayouts ? "on" : "off"}
                onClick={() => setShowRowLayouts((value) => !value)}
              >
                <span className="tiptap-button-text">Rangée</span>
              </Button>
            </DropdownMenuItem>
            {showRowLayouts && (
              <div className="insert-row-layouts" role="group" aria-label="Disposition de la rangée">
                {/* Les 7 dispositions, chacune avec son mini-schéma. */}
                <RowLayoutList onPick={insertRow} />
              </div>
            )}
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={toggleTerminal}>
                <span className="tiptap-button-text">Bloc terminal</span>
              </Button>
            </DropdownMenuItem>
            {/* AJOUTÉ : les blocs de données, dans l'ordre demandé */}
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertKeyFigures}>
                <span className="tiptap-button-text">Chiffres clés</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertRecap}>
                <span className="tiptap-button-text">Fiche récap</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertTimeline}>
                <span className="tiptap-button-text">Chronologie</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertBeforeAfter}>
                <span className="tiptap-button-text">Avant / Après</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={insertVerdict}>
                <span className="tiptap-button-text">Verdict</span>
              </Button>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Button type="button" variant="ghost" onClick={pickGallery}>
                <span className="tiptap-button-text">Galerie (plusieurs images)</span>
              </Button>
            </DropdownMenuItem>
            {/* RETIRÉ (phase 2) : l'entrée provisoire « Sticker Memoji » est remplacée par le
                bouton « Memoji » de la barre d'outils (tiroir ancré en bas de l'éditeur). */}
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

      {/* AJOUTÉ (phase 3) : le message discret de refus (colonne de 2 unités). Il vit À CÔTÉ du
          menu, donc il reste visible même après la fermeture du tiroir. Jamais de window.alert. */}
      {notice && (
        <div className="insert-notice" role="status">
          <span className="insert-notice-text">{notice}</span>
          <button
            type="button"
            className="insert-notice-close"
            aria-label="Masquer le message"
            onClick={() => setNotice(null)}
          >
            ×
          </button>
        </div>
      )}

      {/* AJOUTÉ : le champ de fichier, invisible. Les 4 formats acceptés par le bucket sont proposés.
          `multiple` est posé/retiré juste avant l'ouverture (voir pickImage / pickGallery). */}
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