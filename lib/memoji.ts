// AJOUTÉ : tout le fichier. Accès aux Memoji : URL publique, type, liste mise en cache.
//
// Règle importante : la base ne stocke QU'UN identifiant (data-sticker / blogs.header_memoji).
// Aucune clé étrangère, aucune validation contre la bibliothèque ici : un article qui référence
// un Memoji retiré continue d'afficher son image tant que le fichier est dans le bucket.

// L'URL de base du bucket public « memoji » (fichiers NN.webp à la racine).
// NEXT_PUBLIC_… : la valeur est disponible côté serveur ET côté navigateur.
export const MEMOJI_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/memoji`;

// Nom de fichier d'un Memoji : l'id sur 2 chiffres au minimum (« 01.webp », « 54.webp », « 100.webp »).
export function memojiFileName(id: number): string {
  return `${String(id).padStart(2, "0")}.webp`;
}

// URL publique d'un Memoji. Aucune validation de bibliothèque : juste un entier borné.
// Un id hors bornes est ramené à 1 : on préfère une image de repli à un src cassé.
export function memojiUrl(id: number | string | null | undefined): string {
  const parsed = Math.round(Number(id));
  const safe = Number.isFinite(parsed) && parsed >= 1 && parsed <= 999 ? parsed : 1;
  return `${MEMOJI_BASE}/${memojiFileName(safe)}`;
}

// Une ligne de la table public.memojis.
export type Memoji = {
  id: number; // identité : ne change jamais, jamais réutilisée
  label: string; // nom affiché dans la bibliothèque et en info-bulle
  w: number; // largeur réelle de l'image (px) — sert au ratio d'affichage
  h: number; // hauteur réelle de l'image (px)
  archived_at: string | null; // null = actif ; une date = « retiré » (le fichier reste)
  created_at: string;
};

// --- Cache mémoire des listes ----------------------------------------------
// Le tiroir Memoji peut s'ouvrir souvent : on garde la réponse en mémoire jusqu'à la prochaine
// mutation (invalidateMemojiCache). Clé « active » / « archived ».
const cache = new Map<"active" | "archived", Memoji[]>();

// Vide le cache : à appeler après un import, un renommage, un retrait, une restauration…
export function invalidateMemojiCache(): void {
  cache.clear();
}

/**
 * Liste des Memoji, triée par id.
 * `archived` = false → les actifs (archived_at null) ; true → les retirés.
 * Passe par le client Supabase de la session connectée (jamais de clé de service).
 */
export async function getMemojiList({ archived = false }: { archived?: boolean } = {}): Promise<Memoji[]> {
  const key = archived ? "archived" : "active";
  const cached = cache.get(key);
  if (cached) return cached; // réponse déjà obtenue : aucun aller-retour réseau

  // Import dynamique : ce module reste chargeable côté serveur (il n'a besoin du client
  // navigateur que lorsqu'on demande réellement la liste).
  const { createBrowserSupabase } = await import("@/lib/supabase-browser");
  const supabase = createBrowserSupabase();

  const query = supabase.from("memojis").select("id, label, w, h, archived_at, created_at").order("id", { ascending: true });

  // Supabase demande un filtre explicite : « archived_at IS NULL » ou « IS NOT NULL »
  const { data, error } = archived
    ? await query.not("archived_at", "is", null)
    : await query.is("archived_at", null);

  if (error) throw new Error(error.message);

  const list = (data ?? []) as Memoji[];
  cache.set(key, list);
  return list;
}
