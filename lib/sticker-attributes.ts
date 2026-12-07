// AJOUTÉ : tout le fichier. Validation et bornage des réglages d'un sticker Memoji.
//
// Ce fichier est volontairement SANS dépendance (ni TipTap, ni Supabase, ni DOM) : il est
// utilisé par les trois endroits qui doivent tomber d'accord sur les mêmes bornes —
//   1. l'extension TipTap (lecture/écriture des attributs),
//   2. la NodeView de l'éditeur (déplacement, redimensionnement, rotation),
//   3. lib/journal-html.ts, qui fabrique le HTML public depuis le HTML enregistré.
// Règle absolue rappelée ici : on ne valide JAMAIS l'id contre la bibliothèque (1 à 999 seulement).

// --- Les bornes, écrites UNE seule fois -------------------------------------
export const STICKER_LIMITS = {
  sticker: { min: 1, max: 999 }, // id du Memoji : un entier, rien d'autre
  // MODIFIÉ : x peut désormais sortir de la colonne de texte des deux côtés (gouttières de
  // l'article) : -40 % à gauche, 140 % à droite. C'est ce qui rend un Memoji déplaçable
  // jusqu'au bord droit de la feuille au lieu de rester enfermé dans la colonne.
  x: { min: -40, max: 140 }, // position horizontale, en % de la largeur de colonne
  y: { min: -40, max: 40 }, // décalage vertical, en unités de largeur de colonne (1 unité = 1cqw)
  w: { min: 5, max: 50 }, // largeur, en % de la colonne
  r: { min: -180, max: 180 }, // rotation, en degrés
} as const;

// MODIFIÉ : x + w peut maintenant dépasser largement la colonne (débord dans la gouttière
// droite), tout en restant borné pour qu'un Memoji ne puisse pas partir à l'infini.
const X_PLUS_W_MAX = 165;

// --- Le type manipulé partout ---------------------------------------------
export type StickerAttrs = {
  sticker: number; // id du Memoji (1 à 999) — jamais vérifié contre la bibliothèque
  x: number; // % de la largeur de colonne, -40 à 140 (peut sortir dans les gouttières)
  y: number; // unités de largeur de colonne depuis l'ancre, -40 à 40
  w: number; // % de la largeur de colonne, 5 à 50
  r: number; // degrés, -180 à 180
  flip: boolean; // miroir horizontal (data-flip="1")
  hideMobile: boolean; // masqué sous 600 px (data-hide-mobile="1")
  layer: "front" | "back"; // devant (défaut) ou derrière le texte (data-layer="back")
};

// Les valeurs par défaut demandées : x=70, y=0, w=18, r=0, id fourni à l'insertion
export const STICKER_DEFAULTS: StickerAttrs = {
  sticker: 1,
  x: 70,
  y: 0,
  w: 18,
  r: 0,
  flip: false,
  hideMobile: false,
  layer: "front",
};

// --- Outils de bornage -----------------------------------------------------

// Ramène une valeur quelconque (chaîne, nombre, null…) dans [min, max].
// Une valeur illisible devient `fallback` : on ne devine jamais.
export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(parsed)) return fallback; // « abc », null, undefined…
  if (parsed < min) return min; // borne basse
  if (parsed > max) return max; // borne haute
  return parsed;
}

// Un booléen de sticker ne s'écrit en HTML que par "1" ; tout le reste vaut faux.
export function isFlagOn(value: unknown): boolean {
  return value === true || value === "1" || value === "true" || value === 1;
}

// Ramène un angle quelconque dans [-180, 180] par ENROULEMENT (185° devient -175°).
// AJOUTÉ : la rotation pouvait être bloquée à 180° ; en enroulant, « ↻ +15° » continue
// toujours de tourner au lieu de se figer sur la borne.
export function wrapAngle(value: unknown, fallback = 0): number {
  const parsed =
    typeof value === "number" ? value : Number.parseFloat(String(value ?? "").replace(",", "."));
  if (!Number.isFinite(parsed)) return fallback; // illisible : on ne devine pas
  // ((a + 180) mod 360 + 360) mod 360 - 180 : le résultat reste dans [-180, 180[
  return (((parsed + 180) % 360) + 360) % 360 - 180;
}

// Normalise un jeu d'attributs partiel : c'est LE passage obligé avant écriture.
// Les règles : bornes de STICKER_LIMITS, puis x + w <= X_PLUS_W_MAX.
export function normalizeStickerAttrs(partial: Partial<StickerAttrs> = {}): StickerAttrs {
  // Longueur d'abord : elle intervient dans la règle x + w.
  const w = clampNumber(partial.w, STICKER_LIMITS.w.min, STICKER_LIMITS.w.max, STICKER_DEFAULTS.w);

  const x = clampNumber(partial.x, STICKER_LIMITS.x.min, STICKER_LIMITS.x.max, STICKER_DEFAULTS.x);

  // Si le sticker déborde de plus de 5 %, on le ramène à l'intérieur (x diminue).
  const xBounded = x + w > X_PLUS_W_MAX ? X_PLUS_W_MAX - w : x;

  return {
    // Un id de sticker est TOUJOURS un entier : 4.7 comme "4abc" tombent sur la borne/le défaut
    sticker: Math.round(
      clampNumber(partial.sticker, STICKER_LIMITS.sticker.min, STICKER_LIMITS.sticker.max, STICKER_DEFAULTS.sticker)
    ),
    x: Math.max(STICKER_LIMITS.x.min, Math.round(xBounded * 10) / 10), // 1 décimale suffit
    y: Math.round(clampNumber(partial.y, STICKER_LIMITS.y.min, STICKER_LIMITS.y.max, STICKER_DEFAULTS.y) * 10) / 10,
    w: Math.round(w * 10) / 10,
    r: Math.round(wrapAngle(partial.r, STICKER_DEFAULTS.r)),
    flip: Boolean(partial.flip),
    hideMobile: Boolean(partial.hideMobile),
    layer: partial.layer === "back" ? "back" : "front",
  };
}

// --- Pont DOM : lire ce qu'un div porte déjà ---------------------------------

// Lit les data-* d'un élément (HTML enregistré) et les normalise.
export function stickerAttrsFromElement(element: Element): StickerAttrs {
  const read = (name: string) => element.getAttribute(name);
  return normalizeStickerAttrs({
    sticker: read("data-sticker") as unknown as number,
    x: read("data-x") as unknown as number,
    y: read("data-y") as unknown as number,
    w: read("data-w") as unknown as number,
    r: read("data-r") as unknown as number,
    flip: isFlagOn(read("data-flip")),
    hideMobile: isFlagOn(read("data-hide-mobile")),
    layer: read("data-layer") === "back" ? "back" : "front",
  });
}

// Fabrique les data-* à écrire dans le HTML. Les optionnels n'apparaissent que s'ils servent :
// un sticker normal n'alourdit donc pas le HTML de trois attributs vides.
export function stickerDataAttrs(attrs: StickerAttrs): Record<string, string> {
  const normalized = normalizeStickerAttrs(attrs);
  const out: Record<string, string> = {
    "data-sticker": String(normalized.sticker),
    "data-x": String(normalized.x),
    "data-y": String(normalized.y),
    "data-w": String(normalized.w),
    "data-r": String(normalized.r),
  };
  if (normalized.flip) out["data-flip"] = "1";
  if (normalized.hideMobile) out["data-hide-mobile"] = "1";
  if (normalized.layer === "back") out["data-layer"] = "back";
  // AJOUTÉ : « data-gutter » signale un Memoji qui SORT de la colonne de texte (posé dans la
  // gouttière, possible seulement depuis que la grille existe). Le CSS s'en sert pour le cacher
  // sous le seuil de la grille (styles/article-grid.css) : sans place, mieux vaut pas de Memoji
  // qu'un Memoji coupé en deux.
  if (normalized.x + normalized.w > 100.5) out["data-gutter"] = "1";
  return out;
}

// Les variables CSS consommées par le CSS public et par la NodeView (mêmes valeurs).
export function stickerCssVars(attrs: StickerAttrs): string {
  const normalized = normalizeStickerAttrs(attrs);
  return `--x:${normalized.x};--y:${normalized.y};--w:${normalized.w};--r:${normalized.r}`;
}
