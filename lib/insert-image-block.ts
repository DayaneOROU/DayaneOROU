import type { Editor } from "@tiptap/react" // type de l'éditeur TipTap
import { uploadBlogImage } from "@/lib/upload-blog-image" // notre envoi vers Supabase (compression + bucket)

// Deux types de blocs possibles : l'Image avec légende ou la Capture (fenêtre de navigateur)
export type ImageBlockKind = "captionedImage" | "browserShot"

type Options = {
  pos?: number // position où insérer (dépôt à la souris) ; sinon à la sélection courante
  caption?: string // légende (Image avec légende)
  url?: string // adresse affichée dans la barre (Capture)
}

// Envoie l'image puis insère le bloc. Renvoie null si tout va bien, sinon un message d'erreur lisible.
export async function insertImageBlock(
  editor: Editor,
  file: File,
  kind: ImageBlockKind,
  options: Options = {}
): Promise<string | null> {
  // 1. Envoi (contrôle du format, compression en WebP, bucket) : on récupère l'URL publique
  const result = await uploadBlogImage(file)
  if (!result.url) return result.error ?? "Envoi impossible."

  // 2. L'utilisateur a pu quitter la page pendant l'envoi
  if (editor.isDestroyed) return "L'éditeur a été fermé pendant l'envoi."

  const { pos, caption = "", url = "" } = options

  // 3. Les attributs sont ceux des extensions BrowserShot et CaptionedImage (src, alt, tilt, etc.)
  const block =
    kind === "browserShot"
      ? { type: "browserShot", attrs: { src: result.url, alt: "Capture d'écran", url, tilt: "left" } }
      : { type: "captionedImage", attrs: { src: result.url, alt: caption || "Image", caption, tilt: "left" } }

  // 4. Un paragraphe vide derrière le bloc, pour pouvoir continuer à écrire
  const content = [block, { type: "paragraph" }]

  const chain = editor.chain().focus()
  if (typeof pos === "number") {
    chain.insertContentAt(pos, content).run() // à l'endroit du dépôt
  } else {
    chain.insertContent(content).run() // à la position du curseur
  }
  return null
}