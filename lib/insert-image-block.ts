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

// AJOUTÉ : Galerie — envoie PLUSIEURS images (sélection multiple) puis insère un seul bloc.
// Chaque image passe par la MÊME fonction d'envoi que la Capture / l'Image avec légende
// (contrôle du format, compression en WebP, bucket). Une image refusée n'annule pas les autres :
// on garde celles qui ont réussi et on le dit. Renvoie null, ou un message d'erreur lisible.
export async function insertGalleryBlock(
  editor: Editor,
  files: File[],
  options: { pos?: number } = {}
): Promise<string | null> {
  if (files.length === 0) return "Aucune image choisie."

  const urls: string[] = [] // les URL des images envoyées
  const refused: string[] = [] // les messages d'erreur des images refusées

  // Envois un par un : c'est plus doux pour le réseau et l'ordre des images est celui du choix
  for (const file of files) {
    const result = await uploadBlogImage(file)
    if (result.url) urls.push(result.url)
    else refused.push(result.error ?? "Envoi impossible.")
  }

  // L'utilisateur a pu quitter la page pendant les envois
  if (editor.isDestroyed) return "L'éditeur a été fermé pendant l'envoi."
  if (urls.length === 0) return refused[0] ?? "Aucune image n'a pu être envoyée."

  // Un nœud galleryImage par image (le conteneur exige au moins une image)
  const block = {
    type: "gallery",
    content: urls.map((src) => ({ type: "galleryImage", attrs: { src, alt: "" } })),
  }

  const chain = editor.chain().focus()
  if (typeof options.pos === "number") {
    chain.insertContentAt(options.pos, [block, { type: "paragraph" }]).run()
  } else {
    chain.insertContent([block, { type: "paragraph" }]).run()
  }

  // Certaines images ont été refusées : on le signale sans revenir en arrière
  if (refused.length > 0) {
    return `${refused.length} image(s) non envoyée(s) : ${refused[0]}`
  }
  return null
}