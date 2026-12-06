// AJOUTÉ : tout le fichier. Reconnaître une URL YouTube et en extraire l'identifiant de la vidéo.
// Deux usages : le menu « + Insérer » (au moment de coller l'URL) et le rendu public (revalidation).

// Un identifiant YouTube fait TOUJOURS 11 caractères : lettres, chiffres, tiret et souligné.
export const YOUTUBE_ID_RE = /^[A-Za-z0-9_-]{11}$/;

// Domaines acceptés (sans le « www. » et sans le « m. » mobile)
const HOSTS = ["youtube.com", "youtube-nocookie.com", "youtu.be"];

/**
 * Renvoie l'identifiant à 11 caractères contenu dans une URL YouTube, ou null si l'entrée
 * n'est pas une vidéo YouTube valide. Accepte aussi un identifiant collé seul.
 */
export function extractYouTubeId(input?: string | null): string | null {
  if (!input) return null; // rien à lire
  const raw = input.trim(); // espaces autour collés par erreur
  if (!raw) return null;

  // Cas 1 : on a collé directement l'identifiant (11 caractères)
  if (YOUTUBE_ID_RE.test(raw)) return raw;

  // Cas 2 : c'est une URL (avec ou sans « https:// »)
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null; // texte qui n'a rien d'une URL
  }

  // Le domaine doit être YouTube : on retire « www. » et « m. » avant de comparer
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  if (!HOSTS.includes(host)) return null;

  // Forme « youtube.com/watch?v=ID » (l'identifiant est dans l'adresse, parfois avec d'autres paramètres)
  const v = url.searchParams.get("v");
  if (v && YOUTUBE_ID_RE.test(v)) return v;

  // Formes « youtu.be/ID », « /embed/ID », « /shorts/ID », « /live/ID », « /v/ID »
  const parts = url.pathname.split("/").filter(Boolean);
  const candidate =
    host === "youtu.be"
      ? parts[0]
      : ["embed", "shorts", "live", "v"].includes(parts[0] ?? "")
        ? parts[1]
        : undefined;

  return candidate && YOUTUBE_ID_RE.test(candidate) ? candidate : null;
}

/**
 * Adresse du lecteur « sans cookie » : c'est la seule adresse que le rendu public utilise.
 * L'identifiant doit déjà être validé (11 caractères) avant d'appeler cette fonction.
 */
export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}`;
}
