// AJOUTÉ (phase 3) : les constantes et les bornes du bloc « Rangée », isolées ici.
//
// Pourquoi un fichier séparé ? L'extension (row-extension.ts) importe la vue éditeur
// (row-node.tsx), qui a elle-même besoin des dispositions. En laissant ces valeurs dans
// l'extension, on créait un import circulaire. Elles vivent donc hors du cycle.
import type { Node as PMNode } from "@tiptap/pm/model";

/** Une disposition : un nom lisible et la liste des unités de chaque colonne (somme ≤ 6). */
export type RowLayout = {
  id: string; // identifiant stable
  spans: number[]; // une entrée par colonne : 2, 3, 4 ou 6
  label: string; // texte affiché dans les menus
};

/** Total des unités de la grille : c'est la largeur de référence de la feuille. */
export const ROW_UNITS = 6;

// Les 7 dispositions demandées. L'ordre est celui des menus : 2 colonnes, puis 3, puis 1.
export const ROW_LAYOUTS: RowLayout[] = [
  { id: "3-3", spans: [3, 3], label: "Deux colonnes égales" }, // 3 + 3 = 6
  { id: "2-4", spans: [2, 4], label: "Petite à gauche, large à droite" }, // 2 + 4 = 6
  { id: "4-2", spans: [4, 2], label: "Large à gauche, petite à droite" }, // 4 + 2 = 6
  { id: "2-2-2", spans: [2, 2, 2], label: "Trois colonnes égales" }, // 2 + 2 + 2 = 6
  { id: "4", spans: [4], label: "Colonne seule — 4 unités" }, // 4 < 6 : alignable
  { id: "3", spans: [3], label: "Colonne seule — 3 unités" }, // 3 < 6 : alignable
  { id: "2", spans: [2], label: "Colonne seule — 2 unités" }, // 2 < 6 : alignable
];

/** Les seules valeurs acceptées pour `column.span` (bornées ici : la base ne peut rien imposer). */
export const ALLOWED_SPANS = [2, 3, 4, 6];

/** Les seules valeurs acceptées pour `row.align`. */
export const ALLOWED_ALIGNS = ["left", "center", "right"] as const;

/** Un alignement autorisé. */
export type RowAlign = (typeof ALLOWED_ALIGNS)[number];

/** Ramène une valeur quelconque à un span autorisé (2 par défaut : la plus petite colonne). */
export function normalizeSpan(value: unknown): number {
  const n = Number(value);
  return ALLOWED_SPANS.includes(n) ? n : 2;
}

/** Ramène une valeur quelconque à un alignement autorisé (gauche par défaut). */
export function normalizeAlign(value: unknown): RowAlign {
  const v = String(value ?? "");
  return (ALLOWED_ALIGNS as readonly string[]).includes(v) ? (v as RowAlign) : "left";
}

/** Somme des unités d'une rangée (6 = pleine largeur, moins de 6 = alignable). */
export function rowUnits(row: PMNode): number {
  let total = 0;
  row.forEach((column) => {
    total += normalizeSpan(column.attrs.span);
  });
  return total;
}
