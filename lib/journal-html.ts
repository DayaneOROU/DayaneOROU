// AJOUTÉ : tout le fichier. Préparation du HTML d'un article AVANT injection dans la page publique.
//
// Trois étapes, dans cet ordre :
//   1. le nettoyage du HTML (voir la note ci-dessous) ;
//   2. les figures vidéo (« video-embed ») deviennent un vrai lecteur <iframe> ;
//   3. les ancres de sticker Memoji reçoivent leur <img> et leurs variables CSS ;
//   4. les blocs de code sont colorés (lib/highlight-code) — les couleurs ne sont jamais en base.
//
// ⚠️ NOTE HONNÊTE : ce projet n'a aujourd'hui AUCUN nettoyeur HTML (pas de sanitize-html,
// pas de DOMPurify dans package.json — vérifié). L'étape 1 est donc laissée absente plutôt
// que simulée : une fausse sécurité serait pire que pas de sécurité. C'est ICI, dans
// `toPublicHtml`, que le nettoyage devra être branché le jour où la dépendance est ajoutée.
import { extractYouTubeId, youtubeEmbedUrl } from "@/lib/youtube";
import { highlightCodeBlocks } from "@/lib/highlight-code"; // AJOUTÉ : coloration des blocs de code
import { memojiUrl } from "@/lib/memoji"; // AJOUTÉ : URL publique d'un Memoji
import { normalizeStickerAttrs, stickerCssVars, stickerDataAttrs } from "@/lib/sticker-attributes"; // AJOUTÉ : bornes

// Une figure complète, quelle que soit la casse et les attributs.
const FIGURE_RE = /<figure\b([^>]*)>([\s\S]*?)<\/figure>/gi;
// La classe, en guillemets doubles ou simples.
const CLASS_RE = /\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
// L'identifiant de la vidéo, en guillemets doubles ou simples.
const YT_ID_RE = /\bdata-youtube-id\s*=\s*(?:"([^"]*)"|'([^']*)')/i;
// La légende (son contenu interne, éventuellement avec des marques : gras, italique…).
const CAPTION_RE = /<figcaption\b[^>]*>([\s\S]*?)<\/figcaption>/i;

// Texte brut d'un fragment HTML : pour le titre accessible de l'iframe.
const plainText = (html: string) =>
  html
    .replace(/<[^>]*>/g, " ") // retire les balises
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Remplace chaque <figure class="video-embed" data-youtube-id="…"> VALIDE par la même figure
 * contenant l'<iframe> du lecteur youtube-nocookie.com.
 * Une figure dont l'identifiant est absent ou invalide est laissée telle quelle : le CSS affiche
 * alors la boîte sombre avec le triangle, et aucun code externe n'est chargé.
 */
export function replaceVideoEmbeds(html: string): string {
  return html.replace(FIGURE_RE, (whole: string, attrs: string, inner: string) => {
    // La figure nous intéresse-t-elle ? (la classe « video-embed », quel que soit son ordre)
    const classMatch = CLASS_RE.exec(attrs);
    const classes = (classMatch?.[1] ?? classMatch?.[2] ?? "").split(/\s+/).filter(Boolean);
    if (!classes.includes("video-embed")) return whole; // une autre figure : on n'y touche pas

    // L'identifiant est RELU ET REVALIDÉ ici : rien n'est recopié aveuglément depuis la base.
    // Seuls 11 caractères [A-Za-z0-9_-] peuvent ressortir, donc l'URL construite est sûre.
    const idMatch = YT_ID_RE.exec(attrs);
    const id = extractYouTubeId(idMatch?.[1] ?? idMatch?.[2] ?? null);
    if (!id) {
      // Pas d'iframe, et l'identifiant invalide disparaît de la page publique :
      // le CSS affiche la boîte sombre avec le triangle, rien d'externe n'est chargé.
      const caption = CAPTION_RE.exec(inner)?.[1]?.trim() ?? "";
      return `<figure class="video-embed">${caption ? `<figcaption>${caption}</figcaption>` : ""}</figure>`;
    }

    // La légende éventuelle, conservée telle quelle (mêmes marques que dans l'éditeur)
    const captionHtml = CAPTION_RE.exec(inner)?.[1]?.trim() ?? "";
    const title = plainText(captionHtml) || "Vidéo YouTube";
    // Le titre est un attribut : on neutralise les guillemets qui pourraient le casser
    const safeTitle = title.replace(/"/g, "&quot;").replace(/</g, "&lt;");

    // Le lecteur « sans cookie » : aucune donnée n'est déposée avant lecture
    const iframe = [
      "<iframe",
      ` src="${youtubeEmbedUrl(id)}"`,
      ` title="${safeTitle}"`,
      ` loading="lazy"`,
      ` referrerpolicy="strict-origin-when-cross-origin"`,
      ` allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"`,
      ` allowfullscreen`,
      "></iframe>",
    ].join("");

    // La classe « is-loaded » : le CSS n'affiche la boîte de secours que sans elle
    return (
      `<figure class="video-embed is-loaded" data-youtube-id="${id}">` +
      iframe +
      (captionHtml ? `<figcaption>${captionHtml}</figcaption>` : "") +
      `</figure>`
    );
  });
}

/**
 * Point d'entrée unique du HTML d'article destiné au public.
 * 1) nettoyage (à brancher ici le jour où un nettoyeur est ajouté) ;
 * 2) lecteurs vidéo ; 3) stickers Memoji ; 4) coloration des blocs de code.
 */
export function toPublicHtml(html?: string | null): string {
  const source = html ?? "";
  if (!source) return "";

  // Étape 1 : nettoyage — volontairement absent (voir la note en haut du fichier).
  const cleaned = source;

  // Étape 2 : les figures vidéo deviennent des lecteurs
  const withVideos = replaceVideoEmbeds(cleaned);

  // Étape 3 : chaque ancre de sticker reçoit son image et sa géométrie
  const withStickers = renderStickerAnchors(withVideos);

  // Étape 4 : la coloration vient EN DERNIER : elle n'ajoute que des <span> dans les <pre><code>.
  return highlightCodeBlocks(withStickers);
}

// ---------------------------------------------------------------- stickers Memoji

// Une ancre de sticker : son unique <div> (l'élément est vide en base) et, s'il est vide,
// sa balise fermante tout de suite après.
const STICKER_ANCHOR_RE = /<div\b([^>]*\bclass\s*=\s*["'][^"']*\bsticker-anchor\b[^"']*["'][^>]*)>(\s*<\/div>)?/gi;

// Lit un attribut data-* dans une chaîne d'attributs (guillemets doubles ou simples).
function readDataAttr(attributes: string, name: string): string | null {
  const match = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(attributes);
  if (!match) return null;
  return match[1] ?? match[2] ?? null;
}

/**
 * Convertit chaque <div class="sticker-anchor" data-…> en la même ancre, complétée de :
 *   - son <img> (URL construite depuis l'id, jamais stockée en base) ;
 *   - la variable CSS de géométrie (--x, --y, --w, --r).
 * Les data-* sont RELUS ET BORNÉS ici : la base ne peut pas imposer une valeur hors limites.
 * Aucune vérification contre la bibliothèque : un id inconnu donne simplement une image absente.
 */
export function renderStickerAnchors(html: string): string {
  return html.replace(STICKER_ANCHOR_RE, (_whole: string, attributes: string, closing: string | undefined) => {
    // On relit les attributs utiles ; normalizeStickerAttrs borne tout (id 1-999, x, y, w, r…)
    const attrs = normalizeStickerAttrs({
      sticker: readDataAttr(attributes, "data-sticker") as unknown as number,
      x: readDataAttr(attributes, "data-x") as unknown as number,
      y: readDataAttr(attributes, "data-y") as unknown as number,
      w: readDataAttr(attributes, "data-w") as unknown as number,
      r: readDataAttr(attributes, "data-r") as unknown as number,
      flip: readDataAttr(attributes, "data-flip") === "1",
      hideMobile: readDataAttr(attributes, "data-hide-mobile") === "1",
      layer: readDataAttr(attributes, "data-layer") === "back" ? "back" : "front",
    });

    // Les data-* réécrits sont ceux validés : ce qui sort d'ici ne peut plus être hors bornes.
    const dataAttributes = Object.entries(stickerDataAttrs(attrs))
      .map(([name, value]) => ` ${name}="${value}"`)
      .join("");

    // L'image est décorative : alt vide + aria-hidden, et elle ne capte jamais le clic.
    const image = `<img src="${memojiUrl(attrs.sticker)}" alt="" aria-hidden="true" loading="lazy" decoding="async" draggable="false">`;

    return `<div class="sticker-anchor"${dataAttributes} style="${stickerCssVars(attrs)}">${image}${closing ? "</div>" : ""}`;
  });
}
