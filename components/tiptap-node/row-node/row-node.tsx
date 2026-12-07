"use client";

// AJOUTÉ (phase 3, complété en phase 6) : la vue éditeur d'une rangée, son étiquette et son
// petit menu flottant.
//
// Depuis la phase 6, le menu s'OUVRE TOUT SEUL dès que le curseur entre dans la rangée : plus
// besoin de cliquer sur le déclencheur. Le déclencheur reste là pour refermer / rouvrir à la
// main, et la touche Échap referme.
//
// Le menu propose, dans cet ordre :
//   1. changer de disposition — les mêmes mini-schémas que le bouton « Rangée » et « + Insérer » ;
//   2. changer l'alignement — mêmes icônes que la barre d'outils, grisées quand la rangée
//      remplit déjà les 6 unités (l'alignement n'aurait alors aucun effet) ;
//   3. supprimer la rangée entière — la seule façon de retirer une colonne unique.
//
// Rien de tout cela n'existe dans le HTML enregistré : le rendu public ne voit ni étiquette,
// ni menu, ni contour (voir styles/journal.css).
import { useCallback, useEffect, useState } from "react";
import { NodeViewContent, NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { AlignLeftIcon } from "@/components/tiptap-icons/align-left-icon";
import { AlignCenterIcon } from "@/components/tiptap-icons/align-center-icon";
import { AlignRightIcon } from "@/components/tiptap-icons/align-right-icon";
import { TrashIcon } from "@/components/tiptap-icons/trash-icon";
import { RowLayoutList } from "@/components/tiptap-ui/row-layout-picker/row-layout-picker";
import { ROW_UNITS, normalizeAlign, normalizeSpan } from "@/lib/row-layouts";
import "@/components/tiptap-node/row-node/row-node.scss";

// Les trois alignements, avec l'icône déjà utilisée par la barre d'outils pour chacun.
const ALIGN_CHOICES = [
  { value: "left" as const, label: "Aligner à gauche", Icon: AlignLeftIcon },
  { value: "center" as const, label: "Centrer", Icon: AlignCenterIcon },
  { value: "right" as const, label: "Aligner à droite", Icon: AlignRightIcon },
];

export function RowView({ node, editor, getPos, updateAttributes, deleteNode, selected }: NodeViewProps) {
  // Le curseur est-il DANS cette rangée ? (calculé à chaque changement de sélection)
  const [caretInside, setCaretInside] = useState(false);
  // L'utilisateur a-t-il refermé le menu à la main (Échap ou clic sur le déclencheur) ?
  // Le drapeau retombe dès que le curseur sort de la rangée : le menu se rouvrira à la
  // prochaine entrée, comme demandé.
  const [dismissed, setDismissed] = useState(false);

  // Mesure : le curseur est-il entre le début et la fin de cette rangée ?
  useEffect(() => {
    if (!editor) return;

    const measure = () => {
      // getPos() peut être absent (nœud détruit) : on considère alors « dehors ».
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (pos === undefined || pos === null) {
        setCaretInside(false);
        return;
      }
      const { $from } = editor.state.selection;
      // Bornes incluses : le gapcursor juste avant/après compte comme « dans » la rangée.
      setCaretInside($from.pos >= pos && $from.pos <= pos + node.nodeSize);
    };

    measure(); // état initial, au montage
    editor.on("selectionUpdate", measure); // chaque déplacement du curseur
    editor.on("focus", measure); // retour du focus dans l'éditeur
    return () => {
      editor.off("selectionUpdate", measure);
      editor.off("focus", measure);
    };
  }, [editor, getPos, node.nodeSize]);

  // Sortie de la rangée : on remet le drapeau à zéro pour que le menu se rouvre à la
  // prochaine entrée (sinon un « fermer » resterait collé pour toute la session).
  useEffect(() => {
    if (!caretInside) setDismissed(false);
  }, [caretInside]);

  // Le menu est ouvert quand le curseur est dedans (ou la rangée sélectionnée) et que
  // l'utilisateur ne l'a pas refermé. Aucun clic supplémentaire n'est nécessaire.
  const open = (caretInside || selected) && !dismissed;

  // Échap referme le menu ; une touche de frappe aussi, pour que le panneau ouvert
  // automatiquement ne cache jamais le texte qu'on est en train d'écrire.
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // Clavier DANS le panneau (boutons) : on ne referme pas, sinon le clic serait perdu.
      const target = event.target as HTMLElement | null;
      if (target?.closest?.(".row-chrome")) return;

      if (event.key === "Escape") {
        setDismissed(true); // fermeture explicite
        return;
      }

      // Une touche qui écrit (lettre, chiffre, espace, Effacer, Entrée…) referme le panneau.
      // Les touches de simple déplacement (flèches, Maj, Ctrl…) ne le ferment pas.
      const ecrit = event.key.length === 1 || ["Backspace", "Delete", "Enter"].includes(event.key);
      if (ecrit) setDismissed(true);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  // Les réglages lus dans le document, toujours ramenés dans les valeurs autorisées.
  const align = normalizeAlign(node.attrs.align);

  // Somme des unités et disposition en place ("3-3", "4", …), relues dans le document.
  const spans: number[] = [];
  node.forEach((column) => spans.push(normalizeSpan(column.attrs.span)));
  const activeLayoutId = spans.join("-");
  const units = spans.reduce((total, span) => total + span, 0);

  const canAlign = units < ROW_UNITS; // l'alignement ne sert que sous 6 unités

  // Position absolue de la rangée dans le document (nécessaire aux commandes qui la transforment).
  const rowPos: number | null = typeof getPos === "function" ? getPos() ?? null : null;

  // Change la disposition : on place d'abord le curseur dans la rangée (les commandes s'appuient
  // sur la sélection), puis la commande conserve tout le contenu existant.
  const applyLayout = useCallback(
    (next: number[]) => {
      if (rowPos === null) return;
      // +2 : à l'intérieur de la 1re colonne, dans son premier bloc (jamais dans le vide).
      editor.chain().focus(rowPos + 2).setRowLayout(next).run();
    },
    [editor, rowPos]
  );

  // Change l'alignement : un simple attribut, donc updateAttributes suffit (un seul Ctrl+Z).
  const applyAlign = useCallback(
    (next: "left" | "center" | "right") => {
      updateAttributes({ align: next });
    },
    [updateAttributes]
  );

  return (
    // data-row / data-align : exactement les attributs de la page publique, pour les mêmes
    // sélecteurs CSS. La classe row-wrap ne sert qu'à positionner l'étiquette et le menu.
    <NodeViewWrapper
      data-row=""
      data-align={align}
      className={`row-wrap${selected ? " is-selected" : ""}`}
    >
      {/* contentEditable=false : ni l'étiquette ni le menu ne sont du contenu — ils ne seront
          jamais enregistrés et ne peuvent pas recevoir le curseur. */}
      <div className="row-chrome" contentEditable={false}>
        {/* L'étiquette : elle dit ce qu'est ce bloc et combien il a de colonnes. */}
        <span className="row-label" title="Rangée : cliquez dans une colonne, puis « + Insérer » pour y poser un bloc">
          Rangée · {spans.length} colonne{spans.length > 1 ? "s" : ""}
        </span>

        <div className="row-menu-anchor">
          <button
            type="button"
            className="row-menu-trigger"
            data-open={open ? "true" : "false"}
            aria-label={open ? "Refermer les réglages de la rangée" : "Réglages de la rangée"}
            aria-expanded={open}
            title="Réglages de la rangée"
            onClick={() => setDismissed((value) => !value)} // refermer / rouvrir à la main
          >
            ⠿
          </button>

          {open && (
            <div className="row-menu-panel" role="dialog" aria-label="Réglages de la rangée">
              <p className="row-menu-title">Disposition</p>
              {/* Les mêmes mini-schémas que le bouton « Rangée » et « + Insérer ». */}
              <RowLayoutList onPick={applyLayout} activeId={activeLayoutId} />

              <p className="row-menu-title">Alignement</p>
              <div className="row-menu-actions">
                {ALIGN_CHOICES.map(({ value, label, Icon }) => (
                  <button
                    key={value}
                    type="button"
                    className="row-menu-align"
                    // data-active-state : même convention que les boutons d'alignement de la barre
                    data-active-state={align === value && canAlign ? "on" : "off"}
                    aria-pressed={align === value}
                    aria-label={label}
                    title={canAlign ? label : "Sans effet : la rangée remplit toute la largeur"}
                    disabled={!canAlign}
                    onClick={() => applyAlign(value)}
                  >
                    <Icon className="tiptap-button-icon" />
                  </button>
                ))}

                {/* Supprimer la rangée entière — y compris quand elle n'a qu'une colonne. */}
                <button
                  type="button"
                  className="row-menu-align row-menu-delete"
                  aria-label="Supprimer la rangée"
                  title="Supprimer la rangée"
                  onClick={() => deleteNode()} // la commande retire le nœud entier
                >
                  <TrashIcon className="tiptap-button-icon" />
                </button>
              </div>

              {/* Explication à voix basse : pourquoi les alignements sont grisés. */}
              {!canAlign && (
                <p className="row-menu-hint">Rangée pleine largeur : l&apos;alignement n&apos;a pas d&apos;effet.</p>
              )}

              {/* MODE D'EMPLOI (phase 7) : le geste n'était pas devinable, on l'écrit noir sur blanc.
                  Cette phrase reste toujours visible, dans les deux cas. */}
              <p className="row-menu-hint row-menu-howto">
                Cliquez dans une colonne, puis <strong>+ Insérer</strong> pour y poser un bloc.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Le conteneur des colonnes. La grille CSS (6 unités) est sur cette classe, la même que
          dans le HTML public. `data-span` de chaque colonne pilote sa largeur. */}
      <NodeViewContent className="row-columns" />
    </NodeViewWrapper>
  );
}

export default RowView;
