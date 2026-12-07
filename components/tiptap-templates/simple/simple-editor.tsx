"use client";

import { useCallback, useEffect, useRef, useState } from "react";
// MODIFIÉ : on ajoute useCurrentEditor (lire l'éditeur depuis le contexte) et useEditorState
// (se re-rendre quand la sélection change) pour notre bouton de surlignage maison
import {
  EditorContent,
  EditorContext,
  useCurrentEditor,
  useEditor,
  useEditorState,
  type Editor, // AJOUTÉ : le type de l'éditeur, pour la référence ci-dessous
} from "@tiptap/react";

// --- Tiptap Core Extensions ---
import { StarterKit } from "@tiptap/starter-kit";
import { Image } from "@tiptap/extension-image";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TextAlign } from "@tiptap/extension-text-align";
// RETIRÉ : import { Typography } ... (la typographie automatique remplaçait « ... » et « -> » sans prévenir)
import { Highlight } from "@tiptap/extension-highlight";
import { Subscript } from "@tiptap/extension-subscript";
import { Superscript } from "@tiptap/extension-superscript";
import { FindAndReplace } from "@tiptap/extension-find-and-replace";
import { Selection } from "@tiptap/extensions";

// --- UI Primitives ---
import { Button } from "@/components/tiptap-ui-primitive/button";
import { Spacer } from "@/components/tiptap-ui-primitive/spacer";
import {
  Toolbar,
  ToolbarGroup,
  ToolbarSeparator,
} from "@/components/tiptap-ui-primitive/toolbar";

// --- Tiptap Node ---
import { ImageUploadNode } from "@/components/tiptap-node/image-upload-node/image-upload-node-extension";
import { HorizontalRule } from "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node-extension";
import "@/components/tiptap-node/blockquote-node/blockquote-node.scss";
import "@/components/tiptap-node/code-block-node/code-block-node.scss";
import "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-node.scss";
import "@/components/tiptap-node/list-node/list-node.scss";
import "@/components/tiptap-node/image-node/image-node.scss";
import "@/components/tiptap-node/heading-node/heading-node.scss";
import "@/components/tiptap-node/paragraph-node/paragraph-node.scss";

// --- Tiptap UI ---
import { HeadingDropdownMenu } from "@/components/tiptap-ui/heading-dropdown-menu";
import { ImageUploadButton } from "@/components/tiptap-ui/image-upload-button";
import { ListDropdownMenu } from "@/components/tiptap-ui/list-dropdown-menu";
import { BlockquoteButton } from "@/components/tiptap-ui/blockquote-button";
import { CodeBlockButton } from "@/components/tiptap-ui/code-block-button";
// RETIRÉ : les imports de ColorHighlightPopover, ColorHighlightPopoverContent et
// ColorHighlightPopoverButton (menu de choix de couleurs : la couleur viendra du thème)
import {
  LinkPopover,
  LinkContent,
  LinkButton,
} from "@/components/tiptap-ui/link-popover";
import { MarkButton } from "@/components/tiptap-ui/mark-button";
import { TextAlignButton } from "@/components/tiptap-ui/text-align-button";
import { UndoRedoButton } from "@/components/tiptap-ui/undo-redo-button";
import {
  SearchAndReplace,
  SearchAndReplaceButton,
} from "@/components/tiptap-ui/search-and-replace";

// --- Icons ---
import { ArrowLeftIcon } from "@/components/tiptap-icons/arrow-left-icon";
import { HighlighterIcon } from "@/components/tiptap-icons/highlighter-icon";
import { LinkIcon } from "@/components/tiptap-icons/link-icon";

// --- Hooks ---
import { useIsBreakpoint } from "@/hooks/use-is-breakpoint";
import { useWindowSize } from "@/hooks/use-window-size";
import { useCursorVisibility } from "@/hooks/use-cursor-visibility";

// RETIRÉ : import { ThemeToggle } (mode sombre). Le bouton lune/soleil n'est plus affiché :
// il ajoutait la classe `.dark` sur <html>, ce qui assombrissait TOUT le site (les variables
// de app/globals.css existent aussi en .dark). Pour le remettre un jour : décommenter cette
// ligne ET <ThemeToggle /> dans la barre d'outils ci-dessous.
// import { ThemeToggle } from "@/components/tiptap-templates/simple/theme-toggle";

// --- Lib ---
import { handleImageUpload, MAX_FILE_SIZE } from "@/lib/tiptap-utils";
// AJOUTÉ : envoi + création du bloc pour les dépôts et collages
import { insertImageBlock } from "@/lib/insert-image-block";

// --- Styles ---
import "@/components/tiptap-templates/simple/simple-editor.scss";

// RETIRÉ : import content from ".../data/content.json" (le texte de démonstration)

// AJOUTÉ : le nœud Capture, son style dans l'éditeur, et le menu « + Insérer »
import { BrowserShot } from "@/components/tiptap-extension/browser-shot-extension";
import "@/components/tiptap-node/browser-shot-node/browser-shot-node.scss";
import { InsertDropdownMenu } from "@/components/tiptap-ui/insert-dropdown-menu/insert-dropdown-menu";

// AJOUTÉ : la Note en marge, son style éditeur, et le séparateur dessiné
// (l'import du séparateur reste APRÈS horizontal-rule-node.scss du template, sinon l'ancien trait gagne)
import { MarginNote } from "@/components/tiptap-extension/margin-note-extension";
import "@/components/tiptap-node/margin-note-node/margin-note-node.scss";
import "@/components/tiptap-node/horizontal-rule-node/horizontal-rule-wave.scss";

// AJOUTÉ : l'Image avec légende et les Boutons de projet (extensions + styles éditeur)
import { CaptionedImage } from "@/components/tiptap-extension/captioned-image-extension";
import "@/components/tiptap-node/captioned-image-node/captioned-image-node.scss";
import { ProjectLinks } from "@/components/tiptap-extension/project-links-extension";
import "@/components/tiptap-node/project-links-node/project-links-node.scss";

// AJOUTÉ : le Tableau (extension officielle) et le Bloc terminal (extension + styles éditeur)
import { TableKit } from "@tiptap/extension-table";
import "@/components/tiptap-node/table-node/table-node.scss";
import { TerminalBlock } from "@/components/tiptap-extension/terminal-block-extension";
import "@/components/tiptap-node/terminal-block-node/terminal-block-node.scss";

// AJOUTÉ : l'Encart (4 variantes), le Post-it et le Badge techno (extensions + styles éditeur)
import { Callout } from "@/components/tiptap-extension/callout-extension";
import "@/components/tiptap-node/callout-node/callout-node.scss";
import { PostIt } from "@/components/tiptap-extension/post-it-extension";
import "@/components/tiptap-node/post-it-node/post-it-node.scss";
import { TechBadge } from "@/components/tiptap-extension/tech-badge-extension";
import "@/components/tiptap-node/tech-badge-node/tech-badge-node.scss";

// AJOUTÉ : la Vidéo YouTube (extension + styles éditeur ; l'iframe n'existe QUE sur la page publique)
import { VideoEmbed } from "@/components/tiptap-extension/video-embed-extension";
import "@/components/tiptap-node/video-embed-node/video-embed-node.scss";

// AJOUTÉ : les blocs de données — Chiffres clés, Fiche récap, Chronologie,
// Avant/Après, Verdict, Galerie (chacun a son extension et son style éditeur)
import {
  KeyFigures,
  KeyFigure,
  KeyFigureNum,
  KeyFigureLabel,
} from "@/components/tiptap-extension/key-figures-extension";
import "@/components/tiptap-node/key-figures-node/key-figures-node.scss";
import { Recap, RecapItem, RecapLabel, RecapValue } from "@/components/tiptap-extension/recap-extension";
import "@/components/tiptap-node/recap-node/recap-node.scss";
import {
  Timeline,
  TimelineItem,
  TimelineDate,
  TimelineText,
} from "@/components/tiptap-extension/timeline-extension";
import "@/components/tiptap-node/timeline-node/timeline-node.scss";
import {
  BeforeAfter,
  BeforeAfterCard,
} from "@/components/tiptap-extension/before-after-extension";
import "@/components/tiptap-node/before-after-node/before-after-node.scss";
import { Verdict, VerdictColumn } from "@/components/tiptap-extension/verdict-extension";
import "@/components/tiptap-node/verdict-node/verdict-node.scss";
import { Gallery, GalleryImage } from "@/components/tiptap-extension/gallery-extension";
import "@/components/tiptap-node/gallery-node/gallery-node.scss";

// AJOUTÉ : le sticker Memoji libre (extension + style éditeur). Le nœud ne stocke qu'un id :
// l'image est fabriquée à l'affichage, donc retirer un Memoji de la bibliothèque ne casse rien.
import { StickerAnchor } from "@/components/tiptap-extension/sticker-extension";
import "@/components/tiptap-node/sticker-node/sticker-anchor-node.scss";

// AJOUTÉ (phase 2) : le bouton « Memoji » de la barre et le tiroir de la bibliothèque.
import { MemojiButton } from "@/components/tiptap-ui/memoji-button/memoji-button";
// (le panneau lui-même est rendu par le formulaire, dans sa colonne de droite)

const SEARCH_AND_REPLACE_SCROLL_OPTIONS: ScrollIntoViewOptions = {
  block: "center",
};

// ⚠️ DIAGNOSTIC TEMPORAIRE (à supprimer une fois le bug du sticker confirmé) :
// passez à false pour couper les traces, ou supprimez ces deux lignes et les appels.
const DEBUG_MEMOJI = true;
const debugMemoji = (...args: unknown[]) => {
  if (DEBUG_MEMOJI) console.log("[memoji]", ...args);
};

// AJOUTÉ : bouton « Surligner » à une seule couleur.
// Il applique une balise <mark> SANS couleur : c'est notre CSS (variable --j-mark du thème) qui la peindra.
const HighlightToggleButton = () => {
  const { editor } = useCurrentEditor(); // l'éditeur fourni par EditorContext.Provider plus bas

  // Vrai quand le curseur est dans un texte surligné ; se met à jour à chaque changement de sélection
  const isActive = useEditorState({
    editor,
    selector: (ctx) => Boolean(ctx.editor?.isActive("highlight")),
  });

  if (!editor) return null; // l'éditeur n'est pas encore prêt au premier rendu

  return (
    <Button
      type="button"
      variant="ghost"
      data-active-state={isActive ? "on" : "off"} // le style « enfoncé » du template
      aria-label="Surligner"
      aria-pressed={Boolean(isActive)}
      title="Surligner"
      onMouseDown={(e) => e.preventDefault()} // garde la sélection du texte quand on clique
      onClick={() => editor.chain().focus().toggleHighlight().run()} // pose ou retire le <mark>
    >
      <HighlighterIcon className="tiptap-button-icon" />
    </Button>
  );
};

const MainToolbarContent = ({
  // RETIRÉ : onHighlighterClick (la vue mobile « surligneur » n'existe plus)
  onLinkClick,
  onSearchAndReplaceClick,
  isSearchAndReplaceOpen,
  searchAndReplaceButtonRef,
  isMobile,
  onMemojiClick,
  isMemojiOpen,
}: {
  onLinkClick: () => void;
  onSearchAndReplaceClick: () => void;
  isSearchAndReplaceOpen: boolean;
  searchAndReplaceButtonRef: React.RefObject<HTMLButtonElement | null>;
  isMobile: boolean;
  onMemojiClick: () => void; // AJOUTÉ : ouvre / ferme le tiroir Memoji
  isMemojiOpen: boolean; // AJOUTÉ : état du tiroir (bouton enfoncé ou non)
}) => {
  return (
    <>
      <Spacer />

      <ToolbarGroup>
        <UndoRedoButton action="undo" />
        <UndoRedoButton action="redo" />
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        {/* MODIFIÉ : niveaux [1,2,3,4] -> [2,3,4] : le H1 est déjà le titre de la page */}
        <HeadingDropdownMenu modal={false} levels={[2, 3, 4]} />
        <ListDropdownMenu
          modal={false}
          types={["bulletList", "orderedList", "taskList"]}
        />
        <BlockquoteButton />
        <CodeBlockButton />
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <MarkButton type="bold" />
        <MarkButton type="italic" />
        <MarkButton type="strike" />
        <MarkButton type="code" />
        <MarkButton type="underline" />
        {/* MODIFIÉ : un seul bouton de surlignage, identique sur bureau et mobile
            (avant : popover de couleurs sur bureau, vue spéciale sur mobile) */}
        <HighlightToggleButton />
        {!isMobile ? <LinkPopover /> : <LinkButton onClick={onLinkClick} />}
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <MarkButton type="superscript" />
        <MarkButton type="subscript" />
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <TextAlignButton align="left" />
        <TextAlignButton align="center" />
        <TextAlignButton align="right" />
        <TextAlignButton align="justify" />
      </ToolbarGroup>

      <ToolbarSeparator />

      <ToolbarGroup>
        <ImageUploadButton text="Add" />
        {/* AJOUTÉ : menu « + Insérer » (Capture, Image avec légende, etc.) */}
        <InsertDropdownMenu modal={false} />
        {/* AJOUTÉ (phase 2) : ouvre le tiroir Memoji ancré en bas de l'éditeur */}
        <MemojiButton onClick={onMemojiClick} isOpen={isMemojiOpen} />
      </ToolbarGroup>

      <Spacer />

      {isMobile && <ToolbarSeparator />}

      <ToolbarGroup>
        <SearchAndReplaceButton
          ref={searchAndReplaceButtonRef}
          aria-expanded={isSearchAndReplaceOpen}
          data-active-state={isSearchAndReplaceOpen ? "on" : "off"}
          onClick={onSearchAndReplaceClick}
        />
        {/* RETIRÉ : <ThemeToggle /> — le mode sombre est désactivé pour l'instant (voir l'import). */}
      </ToolbarGroup>
    </>
  );
};

// MODIFIÉ : il ne reste qu'une vue mobile (le lien), donc plus de prop "type"
const MobileToolbarContent = ({ onBack }: { onBack: () => void }) => (
  <>
    <ToolbarGroup>
      <Button variant="ghost" onClick={onBack}>
        <ArrowLeftIcon className="tiptap-button-icon" />
        <LinkIcon className="tiptap-button-icon" />
      </Button>
    </ToolbarGroup>

    <ToolbarSeparator />

    <LinkContent />
  </>
);

type SimpleEditorProps = {
  value?: string; // HTML initial (lu une seule fois, au montage)
  onChange?: (html: string) => void; // appelé à chaque modification
  // AJOUTÉ : le sélecteur de Memoji vit désormais dans la colonne de droite du formulaire
  // (et non plus dans un tiroir en bas de l'éditeur, qui obligeait à défiler).
  memojiPanelOpen?: boolean; // état du panneau, pour le bouton « enfoncé »
  onRequestMemojiPanel?: (mode: "insert" | "replace") => void; // ouverture demandée par l'éditeur
  onCloseMemojiPanel?: () => void; // fermeture demandée par l'éditeur (après un remplacement)
  // L'éditeur remet au parent les quelques actions dont la colonne a besoin.
  onReady?: (api: { insertMemoji: (id: number) => void }) => void;
};

export function SimpleEditor({
  value = "",
  onChange,
  memojiPanelOpen = false,
  onRequestMemojiPanel,
  onCloseMemojiPanel,
  onReady,
}: SimpleEditorProps) {
  const isMobile = useIsBreakpoint();
  const { height } = useWindowSize();
  // MODIFIÉ : "highlighter" retiré des vues possibles
  const [mobileView, setMobileView] = useState<"main" | "link">("main");
  const [isSearchAndReplaceOpen, setIsSearchAndReplaceOpen] = useState(false);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const searchAndReplaceButtonRef = useRef<HTMLButtonElement>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // AJOUTÉ : le tiroir Memoji a été remplacé par un panneau dans la colonne de droite.
  // On ne garde ici que la position du sticker à modifier (mode « Changer de pose »).
  // Position du sticker à modifier (null = mode insertion)
  const replacePosRef = useRef<number | null>(null);

  // AJOUTÉ : l'éditeur n'existe pas encore quand on définit ses réglages : on y accède par une « boîte » (ref)
  const editorRef = useRef<Editor | null>(null);
  const [uploadCount, setUploadCount] = useState(0); // nombre d'images en cours d'envoi

  // AJOUTÉ : envoie des images déposées ou collées, une par une, et insère un bloc
  // « Image avec légende » pour chacune. Doit être défini AVANT useEditor (utilisé dans editorProps).
  const insertImages = useCallback(async (files: File[], pos?: number) => {
    const ed = editorRef.current;
    if (!ed) return;
    setUploadCount((c) => c + files.length); // affiche « Envoi de l'image… »
    let at = pos; // seule la première image va à l'endroit du dépôt
    for (const file of files) {
      const error = await insertImageBlock(ed, file, "captionedImage", { pos: at });
      setUploadCount((c) => c - 1);
      if (error) window.alert(error); // message clair en cas d'échec
      at = undefined; // les suivantes s'insèrent à la position du curseur
    }
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    editorProps: {
      attributes: {
        autocomplete: "off",
        autocorrect: "off",
        autocapitalize: "off",
        "aria-label": "Main content area, start typing to enter text.",
        class: "simple-editor",
      },
      // AJOUTÉ : fichier déposé sur l'éditeur (glisser-déposer depuis l'Explorateur)
      handleDrop: (view, event, _slice, moved) => {
        if (moved) return false; // déplacement d'un bloc existant : comportement normal
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (files.length === 0) return false; // ni fichier ni image : comportement normal
        event.preventDefault(); // empêche le navigateur d'ouvrir le fichier
        const images = files.filter((f) => f.type.startsWith("image/"));
        if (images.length === 0) {
          window.alert("Seules les images sont acceptées.");
          return true;
        }
        // position du pointeur dans le texte, pour insérer l'image là où on l'a lâchée
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        insertImages(images, coords?.pos);
        return true; // on a géré l'événement
      },
      // AJOUTÉ : image collée avec Ctrl+V (capture d'écran Win+Maj+S, image copiée)
      handlePaste: (_view, event) => {
        const data = event.clipboardData;
        if (!data) return false;
        // si du texte accompagne l'image (copie depuis Word, Excel...), on laisse le collage normal
        if (data.getData("text/plain") || data.getData("text/html")) return false;
        const images = Array.from(data.files).filter((f) => f.type.startsWith("image/"));
        if (images.length === 0) return false;
        event.preventDefault();
        insertImages(images);
        return true;
      },
    },
    extensions: [
      StarterKit.configure({
        horizontalRule: false,
        // AJOUTÉ : la couleur du code n'est jamais stockée ; on garde seulement
        // <pre><code class="language-…"> grâce à la langue par défaut « text ».
        codeBlock: { defaultLanguage: "text" },
        link: {
          openOnClick: false,
          enableClickSelection: true,
        },
      }),
      HorizontalRule,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      // MODIFIÉ : multicolor true -> false. Le <mark> n'embarque plus de couleur en dur :
      // elle vient du thème de l'article
      Highlight.configure({ multicolor: false }),
      BrowserShot,
      MarginNote,
      CaptionedImage, // AJOUTÉ : l'Image avec légende (priorité haute, donc avant Image)
      ProjectLinks, // AJOUTÉ : les Boutons code / démo
      TableKit.configure({ table: { resizable: false } }),
      TerminalBlock, // AJOUTÉ : le Bloc terminal
      Callout, // AJOUTÉ : l'Encart (info / astuce / attention / danger)
      PostIt, // AJOUTÉ : le Post-it
      TechBadge, // AJOUTÉ : le Badge techno (marque posée sur le texte)
      VideoEmbed, // AJOUTÉ : la Vidéo YouTube (figure + légende, jamais d'iframe en base)
      // AJOUTÉ : les blocs de données
      KeyFigures,
      KeyFigure,
      KeyFigureNum,
      KeyFigureLabel,
      Recap,
      RecapItem,
      RecapLabel,
      RecapValue,
      Timeline,
      TimelineItem,
      TimelineDate,
      TimelineText,
      BeforeAfter,
      BeforeAfterCard,
      Verdict,
      VerdictColumn,
      Gallery,
      GalleryImage,
      StickerAnchor, // AJOUTÉ : le sticker Memoji (image calculée, jamais stockée)
      Image,
      // RETIRÉ : Typography
      Superscript,
      Subscript,
      Selection,
      FindAndReplace.configure({
        searchDebounceMs: 500,
        injectCSS: false,
      }),
      ImageUploadNode.configure({
        accept: "image/*",
        maxSize: MAX_FILE_SIZE,
        limit: 3,
        upload: handleImageUpload, // inchangé : c'est encore le code de démo (remplacé à l'étape 8)
        onError: (error) => console.error("Upload failed:", error),
      }),
    ],
    // MODIFIÉ : contenu de départ reçu en prop (vide à la création)
    content: value,
    // AJOUTÉ : à chaque modification, on renvoie le HTML au formulaire
    onUpdate: ({ editor }) => onChangeRef.current?.(editor.getHTML()),
  });

  // AJOUTÉ : garde l'éditeur dans la « boîte » pour les gestionnaires de dépôt et de collage
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  // AJOUTÉ : la NodeView d'un sticker appelle ce rappel pour « Changer de pose ».
  // Le sticker concerné est celui de la sélection courante (l'utilisateur vient de cliquer dessus).
  // On demande au parent d'ouvrir la colonne en mode « replace ».
  useEffect(() => {
    if (!editor) return;
    editor.storage.stickerAnchor.onRequestPick = () => {
      replacePosRef.current = editor.state.selection.from; // position du sticker sélectionné
      onRequestMemojiPanel?.("replace");
    };
  }, [editor, onRequestMemojiPanel]);

  // AJOUTÉ : choix d'un Memoji dans la colonne de droite.
  // - mode « replace » : on change l'id du sticker sélectionné, puis on referme la colonne ;
  // - mode « insert » : on pose un nouveau sticker, la colonne reste ouverte pour continuer.
  const handleMemojiPick = useCallback((id: number) => {
    const ed = editorRef.current;
    // --- DIAGNOSTIC TEMPORAIRE ---------------------------------------------
    debugMemoji("id reçu du sélecteur :", id, "| éditeur prêt :", Boolean(ed));
    if (!ed) {
      debugMemoji("ABANDON : la référence de l'éditeur est vide.");
      return;
    }
    const selection = ed.state.selection;
    debugMemoji(
      "sélection :",
      selection.constructor.name, // TextSelection / NodeSelection / GapCursor / AllSelection
      "| from :", selection.from,
      "| to :", selection.to,
      "| ancêtre :", selection.$from.depth >= 1 ? selection.$from.node(1).type.name : "(doc)"
    );
    debugMemoji("doc AVANT :", JSON.stringify(ed.getJSON()));
    // -----------------------------------------------------------------------

    if (replacePosRef.current !== null) {
      const pos = replacePosRef.current;
      replacePosRef.current = null;
      const replaced = ed.chain().focus().setNodeSelection(pos).updateAttributes("stickerAnchor", { sticker: id }).run();
      debugMemoji("mode « changer de pose » ->", replaced);
      onCloseMemojiPanel?.(); // changement de pose terminé : la colonne se referme
      return;
    }

    // La commande vise une position TOUJOURS valide (après le bloc courant, sinon fin du document)
    // et sélectionne le sticker inséré : la valeur renvoyée dit si l'insertion a eu lieu.
    const ok = ed.chain().focus().insertSticker({ sticker: id }).run();
    debugMemoji("insertSticker ->", ok, "(false = rien n'a été inséré)");
    debugMemoji("doc APRÈS :", JSON.stringify(ed.getJSON()));
  }, [onCloseMemojiPanel]);

  // AJOUTÉ : on remet au parent la seule action dont sa colonne a besoin (insérer un Memoji),
  // pour qu'il n'ait pas à manipuler l'éditeur lui-même.
  useEffect(() => {
    onReady?.({ insertMemoji: (id: number) => handleMemojiPick(id) });
  }, [handleMemojiPick, onReady]);

  // AJOUTÉ : clic sur le bouton « Memoji » de la barre d'outils.
  // On annule un éventuel « Changer de pose » en attente, puis on demande la colonne en insertion.
  const requestMemojiPanel = useCallback(() => {
    replacePosRef.current = null;
    onRequestMemojiPanel?.("insert");
    debugMemoji("panneau Memoji demandé (insertion)");
  }, [onRequestMemojiPanel]);

  const rect = useCursorVisibility({
    editor,
    overlayHeight: toolbarRef.current?.getBoundingClientRect().height ?? 0,
  });

  useEffect(() => {
    if (!isMobile && mobileView !== "main") {
      setMobileView("main");
    }
  }, [isMobile, mobileView]);

  const openSearchAndReplace = useCallback(() => {
    setMobileView("main");
    setIsSearchAndReplaceOpen(true);
  }, []);

  const closeSearchAndReplace = useCallback(() => {
    setIsSearchAndReplaceOpen(false);
    searchAndReplaceButtonRef.current?.focus();
  }, []);

  const toggleSearchAndReplace = useCallback(() => {
    if (isSearchAndReplaceOpen) {
      closeSearchAndReplace();
      return;
    }

    openSearchAndReplace();
  }, [closeSearchAndReplace, isSearchAndReplaceOpen, openSearchAndReplace]);

  return (
    // Le tiroir Memoji est positionné par rapport à ce conteneur : il doit être « relative ».
    <div className="simple-editor-wrapper relative">
      <EditorContext.Provider value={{ editor }}>
        <Toolbar
          ref={toolbarRef}
          style={{
            ...(isMobile
              ? {
                  bottom: `calc(100% - ${height - rect.y}px)`,
                }
              : {}),
          }}
        >
          {mobileView === "main" ? (
            <MainToolbarContent
              // RETIRÉ : onHighlighterClick
              onLinkClick={() => setMobileView("link")}
              onSearchAndReplaceClick={toggleSearchAndReplace}
              isSearchAndReplaceOpen={isSearchAndReplaceOpen}
              searchAndReplaceButtonRef={searchAndReplaceButtonRef}
              isMobile={isMobile}
              onMemojiClick={requestMemojiPanel}
              isMemojiOpen={memojiPanelOpen}
            />
          ) : (
            // MODIFIÉ : plus de prop "type"
            <MobileToolbarContent onBack={() => setMobileView("main")} />
          )}
        </Toolbar>

        <SearchAndReplace
          className="simple-editor-search-and-replace"
          open={isSearchAndReplaceOpen}
          onOpen={openSearchAndReplace}
          onClose={closeSearchAndReplace}
          scrollIntoViewOptions={SEARCH_AND_REPLACE_SCROLL_OPTIONS}
        />

        {/* AJOUTÉ : visible pendant l'envoi d'une image déposée ou collée */}
        {uploadCount > 0 && (
          <div role="status" style={{ padding: "8px 16px", fontSize: 13, opacity: 0.7 }}>
            Envoi de l'image…
          </div>
        )}

        <EditorContent
          editor={editor}
          role="presentation"
          className="simple-editor-content"
        />

        {/* RETIRÉ : le tiroir Memoji en bas de l'éditeur. Le sélecteur est désormais dans la
            colonne de droite du formulaire (MemojiPanel), donc visible sans défiler. */}
      </EditorContext.Provider>
    </div>
  );
}