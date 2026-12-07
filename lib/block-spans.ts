// AJOUTÉ : tout le fichier. LA table de référence de la grille des articles.
//
// C'est ici (et seulement ici) qu'on décide, pour chaque type de bloc :
//   - les largeurs autorisées (`allowed`) : 1, 2 ou 3 colonnes visibles ;
//   - la largeur par défaut (`default`), utilisée quand le bloc n'a jamais été réglé
//     (c'est le cas de TOUS les articles écrits avant la grille).
// Changer une règle = changer une ligne de BLOCK_GRID ci-dessous.
//
// Ce fichier est volontairement SANS dépendance (ni TipTap, ni DOM, ni Supabase) : il est lu
// par l'extension TipTap, par le menu de l'éditeur ET par la page publique (indirectement, via
// les data-span / data-pos écrits dans le HTML).
//
// ⚠️ Le SEUIL de la grille (à partir de quelle largeur on passe à 3 colonnes) n'est pas ici :
// il vit dans styles/article-grid.css, dans un unique @media (min-width: 1024px).

// Les trois largeurs possibles, en colonnes VISIBLES
export type BlockSpan = 1 | 2 | 3;

// Les trois positions possibles (sans effet sur un bloc de 3 colonnes)
export type BlockPos = "left" | "center" | "right";

// Nombre d'unités de la grille CSS : 6 unités, donc 1 colonne visible = 2 unités.
// (Les unités servent aux calculs de colonne de départ : 2, 4 ou 6.)
export const GRID_UNITS = 6;

export type BlockGridRule = {
  label: string; // nom lisible, affiché dans le menu de l'éditeur
  allowed: BlockSpan[]; // largeurs proposées dans le menu
  default: BlockSpan; // largeur quand le bloc n'a pas d'attribut data-span
  // AJOUTÉ : la place par défaut du bloc dans sa rangée. Le texte commence à gauche ; les petits
  // blocs (note en marge, post-it) vont à droite, comme la marge du journal. C'est ce qui permet
  // à un texte de 2 colonnes et une note de 1 colonne de se retrouver côte à côte.
  defaultPos?: BlockPos;
};

// ---------------------------------------------------------------------------------------------
// LES RÈGLES, PAR NOM DE NŒUD TIPTAP (les noms réels du schéma, pas les noms affichés)
// ---------------------------------------------------------------------------------------------
export const BLOCK_GRID: Record<string, BlockGridRule> = {
  // --- 3 colonnes seulement, par défaut 3 (blocs de données et de structure) ---
  keyFigures: { label: "Chiffres clés", allowed: [3], default: 3 },
  recap: { label: "Fiche récap", allowed: [3], default: 3 }, // Recap
  verdict: { label: "Verdict", allowed: [3], default: 3 },
  beforeAfter: { label: "Avant / Après", allowed: [3], default: 3 },
  timeline: { label: "Chronologie", allowed: [3], default: 3 },
  table: { label: "Tableau", allowed: [3], default: 3 }, // TableKit
  gallery: { label: "Galerie", allowed: [3], default: 3 },
  horizontalRule: { label: "Séparateur en vague", allowed: [3], default: 3 },

  // --- 2 ou 3 colonnes, par défaut 3 (médias et blocs techniques) ---
  browserShot: { label: "Capture", allowed: [2, 3], default: 3 },
  captionedImage: { label: "Image avec légende", allowed: [2, 3], default: 3 },
  videoEmbed: { label: "Vidéo YouTube", allowed: [2, 3], default: 3 },
  terminalBlock: { label: "Terminal", allowed: [2, 3], default: 3 },
  codeBlock: { label: "Bloc de code", allowed: [2, 3], default: 3 },

  // --- 1 à 3 colonnes, par défaut 3 (blocs d'encadré) ---
  callout: { label: "Encart", allowed: [1, 2, 3], default: 3 },
  projectLinks: { label: "Boutons code / démo", allowed: [1, 2, 3], default: 3 },

  // --- 1 à 3 colonnes, par défaut 2 (le texte courant) ---
  paragraph: { label: "Paragraphe", allowed: [1, 2, 3], default: 2 },
  bulletList: { label: "Liste à puces", allowed: [1, 2, 3], default: 2 },
  orderedList: { label: "Liste numérotée", allowed: [1, 2, 3], default: 2 },
  taskList: { label: "Liste de tâches", allowed: [1, 2, 3], default: 2 }, // TaskList
  blockquote: { label: "Citation", allowed: [1, 2, 3], default: 2 },

  // --- 2 ou 3 colonnes, par défaut 3 (les titres) ---
  // (le niveau — h1 à h4 — est un attribut du même nœud « heading » ; h1 suit la règle aussi)
  heading: { label: "Titre", allowed: [2, 3], default: 3 },

  // --- 1 colonne seulement (petits blocs posés à côté du texte) ---
  // defaultPos: "right" → ils se rangent dans la marge de droite, et le texte qui suit
  // remonte à leur gauche (colonnes 1-4 de la même rangée).
  marginNote: { label: "Note en marge", allowed: [1], default: 1, defaultPos: "right" },
  postIt: { label: "Post-it", allowed: [1], default: 1, defaultPos: "right" },
};

// Le « Badge techno » (techBadge) est une MARQUE TipTap (comme le gras) : elle décore du texte
// existant, ce n'est pas un bloc. Il ne peut donc pas entrer dans la grille — et il n'y entre pas.
// Les nœuds de stickerAnchor (Memoji) restent en position absolue, hors grille : ils ne sont
// volontairement pas listés ici.

// La liste des noms de nœuds concernés (pour l'extension TipTap)
export const GRID_BLOCK_NAMES = Object.keys(BLOCK_GRID);

// ---------------------------------------------------------------------------------------------
// PETITS OUTILS PARTAGÉS
// ---------------------------------------------------------------------------------------------

// La règle d'un nœud, ou null s'il n'est pas soumis à la grille
export function gridRuleFor(nodeName: string | undefined | null): BlockGridRule | null {
  if (!nodeName) return null;
  return BLOCK_GRID[nodeName] ?? null;
}

// Le nombre d'unités de grille d'une largeur : 1 → 2, 2 → 4, 3 → 6
export function spanUnits(span: BlockSpan): number {
  return Math.round((span * GRID_UNITS) / 3);
}

// La colonne de départ (1 à 6) selon la position. Un bloc de 3 colonnes occupe tout.
//   left   → départ automatique (null : c'est le CSS qui décide, place au fil du texte)
//   center → (6 − unités) / 2 + 1
//   right  → 7 − unités
export function gridColumnStart(span: BlockSpan, pos: BlockPos): number | null {
  const units = spanUnits(span);
  if (units >= GRID_UNITS) return 1; // 3 colonnes : toute la grille, pos ignorée
  if (pos === "center") return (GRID_UNITS - units) / 2 + 1;
  if (pos === "right") return GRID_UNITS + 1 - units;
  return null; // « left » = placement automatique
}

// Normalise une valeur lue dans le HTML (chaîne ou nombre) en largeur valide, ou null.
export function parseSpan(value: unknown): BlockSpan | null {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  if (parsed === 1 || parsed === 2 || parsed === 3) return parsed;
  return null; // illisible ou hors bornes : on ne devine pas, le défaut du type s'appliquera
}

// Normalise une valeur lue dans le HTML en position valide, ou null.
export function parsePos(value: unknown): BlockPos | null {
  if (value === "left" || value === "center" || value === "right") return value;
  return null;
}

// Ce qu'il faut appliquer pour un nœud : la valeur stockée si elle existe, sinon le défaut.
export function effectiveGrid(nodeName: string, attrs: Record<string, unknown>) {
  const rule = gridRuleFor(nodeName);
  if (!rule) return null;
  const storedSpan = parseSpan(attrs.span);
  const storedPos = parsePos(attrs.pos);
  // Une largeur stockée mais interdite par la config retombe sur le défaut du type
  const span = storedSpan && rule.allowed.includes(storedSpan) ? storedSpan : rule.default;
  // Même raisonnement pour la place : la valeur choisie, sinon celle du type (gauche par défaut)
  const pos = storedPos ?? rule.defaultPos ?? ("left" as BlockPos);
  return { rule, span, pos };
}
