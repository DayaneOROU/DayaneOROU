import { createBrowserSupabase } from "@/lib/supabase-browser"; // client navigateur : il porte la session de l'utilisateur connecté

const BUCKET = "blog-images"; // le bucket créé dans Supabase
const MAX_WIDTH = 1600; // largeur maximale après réduction (px)
const MAX_GIF_BYTES = 5 * 1024 * 1024; // un GIF n'est pas recompressé : il doit déjà tenir dans les 5 Mo du bucket
const MAX_INPUT_BYTES = 20 * 1024 * 1024; // garde-fou avant de décoder une image : au-delà, on refuse
const MAX_OUTPUT_BYTES = 5 * 1024 * 1024; // limite du bucket, vérifiée sur le fichier FINAL envoyé

// Types acceptés (SVG volontairement exclu)
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// Extension de fichier selon le type MIME
const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

// Résultat : soit l'URL publique, soit un message d'erreur lisible (même forme que createBlog)
export type UploadResult = { url: string; error?: undefined } | { url?: undefined; error: string };

// Réduit l'image à 1600 px de large max et la convertit en WebP ; renvoie le fichier à envoyer
async function compress(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file; // un GIF animé perdrait son animation : on l'envoie tel quel

  const bitmap = await createImageBitmap(file); // décode l'image en mémoire
  const scale = Math.min(1, MAX_WIDTH / bitmap.width); // 1 = pas de réduction ; jamais d'agrandissement
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas"); // « feuille de dessin » invisible
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file; // pas de canvas disponible : on envoie l'original
  }
  ctx.drawImage(bitmap, 0, 0, width, height); // redessine l'image à la bonne taille
  bitmap.close(); // libère la mémoire

  // Encode en WebP, qualité 85 %. (Certains navigateurs, comme Safari, renvoient un autre format : on vérifie plus bas)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));

  // Si l'encodage a échoué, ou si le résultat n'est pas plus léger alors qu'on n'a rien réduit : on garde l'original
  if (!blob || (scale === 1 && blob.size >= file.size)) return file;
  return blob;
}

// Envoie une image dans le bucket et renvoie son URL publique
export async function uploadBlogImage(file: File): Promise<UploadResult> {
  // 1. Contrôles avant tout travail
  if (!ALLOWED.includes(file.type)) {
    return { error: "Format non pris en charge (JPEG, PNG, WebP ou GIF)." };
  }
  if (file.size > MAX_INPUT_BYTES) {
    return { error: "Image trop lourde (20 Mo maximum avant compression)." };
  }
  if (file.type === "image/gif" && file.size > MAX_GIF_BYTES) {
    return { error: "GIF trop lourd (5 Mo maximum)." };
  }

  try {
    // 2. Compression
    const blob = await compress(file);
    if (blob.size > MAX_OUTPUT_BYTES) {
      return { error: "Image encore trop lourde après compression (5 Mo maximum)." };
    }

    // 3. Chemin unique : blog/<année>/<uuid>.<extension> (le type final peut différer de l'original)
    const type = blob.type || file.type;
    const path = `blog/${new Date().getFullYear()}/${crypto.randomUUID()}.${EXT[type] ?? "bin"}`;

    // 4. Envoi
    const supabase = createBrowserSupabase();
    const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
      contentType: type, // type MIME enregistré
      cacheControl: "31536000", // cache d'un an (secondes) : le nom est unique, le fichier ne change jamais
      upsert: false, // ne jamais écraser un fichier existant
    });

    if (error) {
      // Cas typique : session expirée, la politique de sécurité refuse l'écriture
      if (error.message.toLowerCase().includes("row-level security")) {
        return { error: "Envoi refusé : reconnectez-vous puis réessayez." };
      }
      return { error: error.message };
    }

    // 5. URL publique (le bucket est public)
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return { url: data.publicUrl };
  } catch (e) {
    // décodage impossible (fichier corrompu, par exemple)
    return { error: e instanceof Error ? e.message : "Envoi impossible." };
  }
}