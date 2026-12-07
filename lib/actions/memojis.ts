// lib/actions/memojis.ts
"use server";

// AJOUTÉ : tout le fichier. Server Actions de la bibliothèque de Memoji.
//
// Règles tenues ici :
//  - toutes les mutations passent par le client Supabase de la SESSION (aucune clé de service) ;
//  - un Memoji « retiré » n'est jamais supprimé de force : les articles continuent de l'afficher ;
//  - la suppression définitive est refusée si un article (publié OU brouillon) l'utilise,
//    header_memoji compris ;
//  - l'usage est calculé en UN SEUL passage sur blogs (pas une requête par Memoji).
import { revalidatePath } from "next/cache";
import { createSupabaseServer } from "@/lib/supabase-server";
import { memojiFileName, type Memoji } from "@/lib/memoji";

const TABLE = "memojis";
const BUCKET = "memoji";
const MEMOJI_PAGE = "/dayane/dashboard/memojis";

// --- Validation partagée ----------------------------------------------------

// Un identifiant de Memoji : entier de 1 à 999. Tout le reste est refusé (null).
function readMemojiId(value: unknown): number | null {
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 999) return null;
  return parsed;
}

// Un libellé : texte court, sans balise. 60 caractères suffisent pour un nom de Memoji.
function readLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value.trim().replace(/\s+/g, " ");
  if (!label) return null;
  return label.slice(0, 60);
}

// Dimensions envoyées par l'import (après redimensionnement navigateur) : 1 à 4000 px.
function readDimension(value: unknown): number | null {
  const parsed = Math.round(Number(value));
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 4000) return null;
  return parsed;
}

// --- LECTURE ----------------------------------------------------------------

// Toute la bibliothèque (actifs ET retirés), triée par id. Le tri par id garde l'ordre
// des fichiers NN.webp quand un nouvel import arrive.
export async function getMemojis(): Promise<Memoji[]> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, label, w, h, archived_at, created_at")
    .order("id", { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as Memoji[];
}

// Usage d'un Memoji : { id: { count, blogs: [{ id, title }] } }.
export type MemojiUsage = Record<number, { count: number; blogs: { id: string; title: string }[] }>;

/**
 * Compte les articles qui utilisent chaque Memoji, en UN SEUL passage.
 * Un article compte une fois par Memoji, qu'il le place 1 ou 5 fois (badge « Utilisé dans N article(s) »).
 * On lit content pour y chercher data-sticker="…" ; on lit aussi header_memoji (en-tête d'article).
 */
export async function getMemojiUsage(): Promise<MemojiUsage> {
  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.from("blogs").select("id, title, content, header_memoji");

  if (error) throw new Error(error.message);

  const usage: MemojiUsage = {};
  // Expression régulière compilée une seule fois (pas une par article)
  const stickerRe = /data-sticker="(\d{1,3})"/g;

  for (const blog of data ?? []) {
    // Les ids présents dans CET article, sans doublon
    const ids = new Set<number>();

    const content = typeof blog.content === "string" ? blog.content : "";
    stickerRe.lastIndex = 0; // remise à zéro : le drapeau /g garde un état entre deux appels
    let match: RegExpExecArray | null;
    while ((match = stickerRe.exec(content)) !== null) {
      const id = Number(match[1]);
      if (id >= 1 && id <= 999) ids.add(id);
    }

    // Le Memoji d'en-tête compte comme une utilisation
    const header = readMemojiId(blog.header_memoji);
    if (header !== null) ids.add(header);

    for (const id of ids) {
      const entry = (usage[id] ??= { count: 0, blogs: [] });
      entry.count += 1;
      entry.blogs.push({ id: String(blog.id), title: blog.title ?? "(sans titre)" });
    }
  }

  return usage;
}

// --- MUTATIONS --------------------------------------------------------------

// Renommer un Memoji (édition en place dans la grille).
export async function renameMemoji(id: unknown, label: unknown): Promise<{ error: string | null }> {
  const memojiId = readMemojiId(id);
  const cleanLabel = readLabel(label);
  if (memojiId === null) return { error: "Identifiant de Memoji invalide." };
  if (!cleanLabel) return { error: "Le libellé est obligatoire." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.from(TABLE).update({ label: cleanLabel }).eq("id", memojiId);

  if (error) return { error: error.message };
  revalidatePath(MEMOJI_PAGE);
  return { error: null };
}

// Retirer un Memoji : archived_at = maintenant. Le fichier reste, les articles continuent de l'afficher.
export async function archiveMemoji(id: unknown): Promise<{ error: string | null }> {
  const memojiId = readMemojiId(id);
  if (memojiId === null) return { error: "Identifiant de Memoji invalide." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase
    .from(TABLE)
    .update({ archived_at: new Date().toISOString() })
    .eq("id", memojiId);

  if (error) return { error: error.message };
  revalidatePath(MEMOJI_PAGE);
  return { error: null };
}

// Restaurer un Memoji retiré : archived_at repasse à null.
export async function restoreMemoji(id: unknown): Promise<{ error: string | null }> {
  const memojiId = readMemojiId(id);
  if (memojiId === null) return { error: "Identifiant de Memoji invalide." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.from(TABLE).update({ archived_at: null }).eq("id", memojiId);

  if (error) return { error: error.message };
  revalidatePath(MEMOJI_PAGE);
  return { error: null };
}

/**
 * Supprimer DÉFINITIVEMENT : seulement si aucun article ne l'utilise.
 * Le contrôle est refait ici (côté serveur) : l'interface ne suffit jamais.
 * L'image est retirée du bucket seulement si la ligne a bien été supprimée.
 */
export async function deleteMemojiPermanently(id: unknown): Promise<{ error: string | null }> {
  const memojiId = readMemojiId(id);
  if (memojiId === null) return { error: "Identifiant de Memoji invalide." };

  const supabase = await createSupabaseServer();

  // Re-comptage serveur : la vérité vient de la base, pas du bouton affiché
  const usage = await getMemojiUsage();
  const used = usage[memojiId]?.count ?? 0;
  if (used > 0) {
    return { error: `Impossible : ce Memoji est encore utilisé dans ${used} article(s).` };
  }

  const { error } = await supabase.from(TABLE).delete().eq("id", memojiId);
  if (error) return { error: error.message };

  // Le fichier ne sert plus à personne : on le retire du bucket.
  // Une erreur ici n'est pas bloquante (le fichier peut déjà être absent).
  await supabase.storage.from(BUCKET).remove([memojiFileName(memojiId)]);

  revalidatePath(MEMOJI_PAGE);
  return { error: null };
}

/**
 * Créer la LIGNE d'un nouveau Memoji et renvoyer son id.
 * L'import fait exprès dans cet ordre : la ligne d'abord (pour connaître l'id donc le nom
 * du fichier NN.webp), l'envoi du fichier ensuite. Si l'envoi échoue, le navigateur appelle
 * deleteMemojiRow pour ne pas laisser de ligne orpheline.
 */
export async function createMemojiRow(input: {
  label: unknown;
  w: unknown;
  h: unknown;
}): Promise<{ id?: number; error: string | null }> {
  const label = readLabel(input.label);
  const width = readDimension(input.w);
  const height = readDimension(input.h);
  if (!label) return { error: "Le libellé est obligatoire." };
  if (width === null || height === null) return { error: "Dimensions invalides." };

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase
    .from(TABLE)
    .insert({ label, w: width, h: height })
    .select("id")
    .single();

  if (error) return { error: error.message };
  return { id: Number(data.id), error: null };
}

// Annulation d'un import : supprime la ligne créée quand l'envoi du fichier a échoué.
export async function deleteMemojiRow(id: unknown): Promise<{ error: string | null }> {
  const memojiId = readMemojiId(id);
  if (memojiId === null) return { error: "Identifiant de Memoji invalide." };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.from(TABLE).delete().eq("id", memojiId);

  if (error) return { error: error.message };
  revalidatePath(MEMOJI_PAGE);
  return { error: null };
}
