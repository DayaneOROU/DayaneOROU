// AJOUTÉ (phase 2) : le bloc « Rangée » — il remplace l'ancien nœud « twoColumns ».
//
// Une rangée contient 1 à 3 colonnes. La grille interne fait 6 unités : chaque colonne déclare
// le nombre d'unités qu'elle occupe (2, 3, 4 ou 6). Une rangée dont la somme des unités vaut 6
// remplit la largeur ; en dessous, elle peut être calée à gauche, au centre ou à droite.
//
// Contrat HTML (le même en base, dans l'éditeur et sur la page publique) :
//   <div class="row-columns" data-row="" data-align="center">
//     <div data-span="4">…blocs…</div>
//     <div data-span="2">…blocs…</div>
//   </div>
// Les data-* sont volontairement des noms simples : ils pourront être mis en liste blanche
// le jour où un nettoyeur HTML sera branché dans lib/journal-html.ts.
//
// ANCIEN BALISAGE (compatibilité) : un article qui contient encore
//   <div class="two-columns" data-ratio="50-50">
//     <div class="two-columns-left">…</div><div class="two-columns-right">…</div>
//   </div>
// se recharge sans perte : il est relu comme une rangée 3 + 3 (voir parseHTML ci-dessous).
import { Node, mergeAttributes } from "@tiptap/core";
import type { EditorState } from "@tiptap/pm/state";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";

// ---------------------------------------------------------------- dispositions prédéfinies

/** Une disposition : un nom lisible et la liste des unités de chaque colonne (somme ≤ 6). */
export type RowLayout = {
  id: string; // identifiant stable (utilisé par les menus et les tests)
  spans: number[]; // une entrée par colonne : 2, 3, 4 ou 6
  label: string; // texte affiché dans le menu
};

// Les 7 dispositions demandées. L'ordre est celui du menu : 2 colonnes, puis 3, puis 1.
export const ROW_LAYOUTS: RowLayout[] = [
  { id: "3-3", spans: [3, 3], label: "Deux colonnes égales" }, // 3 + 3 = 6
  { id: "2-4", spans: [2, 4], label: "Petite à gauche, large à droite" }, // 2 + 4 = 6
  { id: "4-2", spans: [4, 2], label: "Large à gauche, petite à droite" }, // 4 + 2 = 6
  { id: "2-2-2", spans: [2, 2, 2], label: "Trois colonnes égales" }, // 2 + 2 + 2 = 6
  { id: "4", spans: [4], label: "Colonne seule — 4 unités" }, // 4 < 6 : alignable
  { id: "3", spans: [3], label: "Colonne seule — 3 unités" }, // 3 < 6 : alignable
  { id: "2", spans: [2], label: "Colonne seule — 2 unités" }, // 2 < 6 : alignable
];

/** Total des unités de la grille : c'est la largeur de référence de la feuille. */
export const ROW_UNITS = 6;

/** Les seules valeurs acceptées pour `column.span`. Bornées ici : la base ne peut rien imposer. */
const ALLOWED_SPANS = [2, 3, 4, 6];

/** Les seules valeurs acceptées pour `row.align`. */
const ALLOWED_ALIGNS = ["left", "center", "right"];

/** Ramène une valeur quelconque à un span autorisé (2 par défaut : la plus petite colonne). */
export function normalizeSpan(value: unknown): number {
  const n = Number(value);
  return ALLOWED_SPANS.includes(n) ? n : 2;
}

/** Ramène une valeur quelconque à un alignement autorisé (gauche par défaut). */
export function normalizeAlign(value: unknown): "left" | "center" | "right" {
  const v = String(value ?? "");
  return (ALLOWED_ALIGNS.includes(v) ? v : "left") as "left" | "center" | "right";
}

/** Somme des unités d'une rangée (6 = pleine largeur, moins de 6 = alignable). */
export function rowUnits(row: PMNode): number {
  let total = 0;
  row.forEach((column) => {
    total += normalizeSpan(column.attrs.span);
  });
  return total;
}

// ---------------------------------------------------------------- lecture de la sélection

/**
 * Le nœud « rangée » qui contient le curseur, avec sa position absolue.
 * `null` si le curseur n'est pas dans une rangée. Sert aux commandes et aux menus.
 */
export function findRowAt(state: EditorState): { node: PMNode; pos: number } | null {
  const { $from } = state.selection;
  // On remonte la pile des parents : le premier nœud nommé « row » est celui qui nous occupe.
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === "row") {
      return { node, pos: $from.before(depth) };
    }
  }
  return null;
}

/**
 * Vrai si le curseur est dans une colonne de 2 unités (la plus étroite).
 * Sert à refuser les images, captures et galeries : leur largeur minimale ne passe pas.
 */
export function isInNarrowColumn(state: EditorState): boolean {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.name === "rowColumn") {
      return normalizeSpan(node.attrs.span) === 2; // seule la colonne de 2 unités est refusée
    }
  }
  return false; // hors d'une colonne : rien à refuser
}

/** Un paragraphe vide : le contenu par défaut d'une colonne, jamais une colonne « morte ». */
function isEmptyParagraph(node: PMNode): boolean {
  return node.type.name === "paragraph" && node.content.size === 0;
}

/** Position du premier champ de texte à partir de `from` : pour poser le curseur après insertion. */
function firstTextblockPos(doc: PMNode, from: number): number {
  let target: number | null = null;
  doc.nodesBetween(from, Math.min(doc.content.size, from + 800), (node, pos) => {
    if (target !== null) return false; // déjà trouvé : on arrête le parcours
    if (node.isTextblock) {
      target = pos + 1; // +1 = l'intérieur du champ
      return false;
    }
    return true;
  });
  return target ?? from;
}

// ---------------------------------------------------------------- nœud « rangée »

export interface RowOptions {
  /** À mettre à false pour désactiver le raccourci clavier d'insertion. */
  enableShortcut: boolean;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    row: {
      /** Insère une rangée à la disposition donnée (par défaut 3 + 3) et pose le curseur dedans. */
      insertRow: (spans?: number[]) => ReturnType;
      /** Change la disposition de la rangée qui contient le curseur (le contenu est conservé). */
      setRowLayout: (spans: number[]) => ReturnType;
      /** Aligne la rangée (sans effet si elle remplit déjà les 6 unités). */
      setRowAlign: (align: "left" | "center" | "right") => ReturnType;
      /** Supprime la rangée entière qui contient le curseur. */
      deleteRow: () => ReturnType;
    };
  }
}

export const Row = Node.create<RowOptions>({
  name: "row",
  group: "block", // une rangée est un bloc comme un paragraphe : elle se place dans la feuille
  content: "rowColumn+", // 1 à 3 colonnes (le maximum est borné par les commandes)
  defining: true, // une rangée garde son type quand on colle du contenu autour
  isolating: true, // le curseur ne traverse pas la frontière : c'est ce qui rend le gapcursor utile
  draggable: true, // on peut la déplacer d'un bloc à l'autre

  addOptions() {
    return { enableShortcut: true };
  },

  addAttributes() {
    return {
      align: {
        default: "left", // par défaut : calée à gauche
        parseHTML: (element: HTMLElement) => normalizeAlign(element.getAttribute("data-align")),
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-align": normalizeAlign(attributes.align),
        }),
      },
    };
  },

  parseHTML() {
    return [
      // Nouveau balisage : <div class="row-columns" data-row …>
      { tag: "div[data-row]", priority: 60 },
      // ANCIEN balisage : <div class="two-columns"> : relu comme une rangée (3 + 3 par défaut).
      { tag: "div.two-columns", priority: 60 },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    // On écrit data-row (marqueur) et data-align (alignement). La classe row-columns porte la
    // grille CSS, la même dans l'éditeur et sur la page publique.
    return [
      "div",
      mergeAttributes({ class: "row-columns", "data-row": "" }, HTMLAttributes),
      0, // les colonnes se placent ici
    ];
  },

  addCommands() {
    return {
      // Insère une rangée au début du bloc de premier niveau qui contient le curseur.
      insertRow:
        (spans = [3, 3]) =>
        ({ state, chain }) => {
          const { $from } = state.selection;
          // On insère au niveau de la feuille (jamais au milieu d'un paragraphe).
          const pos = $from.depth > 0 ? $from.before(1) : 0;

          // Une colonne par entrée : chacune démarre avec un paragraphe vide (jamais une colonne morte).
          const columns = spans.map((span) => ({
            type: "rowColumn",
            attrs: { span: normalizeSpan(span) },
            content: [{ type: "paragraph" }],
          }));

          return chain()
            .insertContentAt(pos, { type: "row", attrs: { align: "left" }, content: columns })
            .focus()
            .command(({ tr }) => {
              // Curseur dans le premier champ de la première colonne.
              tr.setSelection(TextSelection.near(tr.doc.resolve(firstTextblockPos(tr.doc, pos))));
              return true;
            })
            .run();
        },

      // Change la disposition en CONSERVANT le contenu déjà écrit.
      setRowLayout:
        (spans) =>
        ({ state, tr, dispatch }) => {
          const found = findRowAt(state);
          if (!found) return false; // curseur hors d'une rangée : rien à faire

          const { node: rowNode, pos: rowPos } = found;

          // 1. On lit le contenu de chaque colonne actuelle (une liste de blocs par colonne).
          const oldColumns: PMNode[][] = [];
          rowNode.forEach((column) => {
            const blocks: PMNode[] = [];
            column.forEach((block) => blocks.push(block));
            oldColumns.push(blocks);
          });

          // 2. Une nouvelle colonne par unité demandée ; on y replace le contenu de même rang.
          //    (toJSON : on repasse par du JSON pour reconstruire un document neuf et propre.)
          const newColumns: { span: number; blocks: Record<string, unknown>[] }[] = spans.map(
            (span, index) => ({
              span: normalizeSpan(span),
              // Si l'ancienne colonne existait, on garde ses blocs ; sinon un paragraphe vide.
              blocks: oldColumns[index]?.length
                ? oldColumns[index].map((block) => block.toJSON() as Record<string, unknown>)
                : [{ type: "paragraph" }],
            })
          );

          // 3. Si la nouvelle disposition a MOINS de colonnes, on ne jette rien : les blocs des
          //    colonnes en trop sont ajoutés à la fin de la dernière colonne (sauf paragraphes vides).
          for (let index = spans.length; index < oldColumns.length; index++) {
            const last = newColumns[newColumns.length - 1];
            const leftovers = oldColumns[index]
              .filter((block) => !isEmptyParagraph(block)) // on jette seulement les vides
              .map((block) => block.toJSON() as Record<string, unknown>);
            if (leftovers.length) {
              last.blocks.push(...leftovers);
            }
          }

          // 4. Une colonne ne doit jamais rester sans bloc : on garantit un paragraphe vide.
          newColumns.forEach((column) => {
            if (!column.blocks.length) column.blocks.push({ type: "paragraph" });
          });

          // 5. On remplace la rangée entière en un seul pas d'historique (un seul Ctrl+Z).
          const nextRow = state.schema.nodeFromJSON({
            ...rowNode.toJSON(),
            content: newColumns.map((column) => ({
              type: "rowColumn",
              attrs: { span: column.span },
              content: column.blocks,
            })),
          });
          if (dispatch) {
            tr.replaceWith(rowPos, rowPos + rowNode.nodeSize, nextRow);
            dispatch(tr);
          }
          return true;
        },

      // Aligne la rangée. L'attribut est toujours écrit ; le CSS ne l'applique que sous 6 unités.
      setRowAlign:
        (align) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, { align: normalizeAlign(align) }),

      // Supprime la rangée entière — c'est la seule façon de retirer une colonne unique.
      deleteRow:
        () =>
        ({ commands }) =>
          commands.deleteNode(this.name),
    };
  },

  addKeyboardShortcuts(): Record<string, () => boolean> {
    if (!this.options.enableShortcut) return {}; // raccourci désactivable par configuration
    return {
      // Ctrl/Cmd + Alt + R : insérer une rangée 3 + 3 (l'ancien raccourci était Mod-Alt-C)
      "Mod-Alt-r": () => this.editor.commands.insertRow([3, 3]),
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        // GARDE-FOU : une rangée ne peut pas être posée DANS une colonne (pas d'imbrication).
        // On refuse la transaction fautive plutôt que de supprimer du contenu après coup.
        filterTransaction: (transaction, state) => {
          if (!transaction.docChanged) return true; // rien n'est déplacé : on laisse passer
          const before = countNestedRows(state.doc);
          const after = countNestedRows(transaction.doc);
          return after <= before; // on n'accepte jamais une imbrication supplémentaire
        },
      }),
    ];
  },
});

/** Compte les rangées dont le parent est une colonne (donc imbriquées : interdit). */
function countNestedRows(doc: PMNode): number {
  let count = 0;
  doc.descendants((node, pos) => {
    if (node.type.name !== "row") return true; // on continue le parcours
    const $pos = doc.resolve(pos);
    if ($pos.parent.type.name === "rowColumn") count++; // rangée dans une colonne
    return true;
  });
  return count;
}

// ---------------------------------------------------------------- nœud « colonne »

export const RowColumn = Node.create({
  name: "rowColumn",
  content: "block+", // n'importe quel bloc existant… (la rangée est exclue par le garde-fou)
  defining: true,
  isolating: true, // le curseur reste dans la colonne : pas de fuite vers la voisine

  addAttributes() {
    return {
      span: {
        default: 2, // la plus petite colonne par défaut
        parseHTML: (element: HTMLElement) => normalizeSpan(element.getAttribute("data-span")),
        renderHTML: (attributes: Record<string, unknown>) => ({
          "data-span": String(normalizeSpan(attributes.span)),
        }),
      },
    };
  },

  parseHTML() {
    return [
      // Nouveau balisage : <div data-span="4">
      { tag: "div[data-span]", priority: 60 },
      // ANCIEN balisage : les deux moitiés de « two-columns » deviennent 3 + 3.
      { tag: "div.two-columns-left", priority: 60, attrs: { span: 3 } },
      { tag: "div.two-columns-right", priority: 60, attrs: { span: 3 } },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    // Aucune classe : seule la grille du parent compte, et data-span suffit à la piloter.
    return ["div", mergeAttributes(HTMLAttributes), 0];
  },
});
