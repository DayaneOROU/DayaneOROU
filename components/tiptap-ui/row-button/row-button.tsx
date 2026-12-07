"use client";

// AJOUTÉ (phase 6) : le bouton « Rangée » de la barre d'outils principale.
//
// Il est posé juste à côté du bouton « + Insérer ». Un clic ouvre les 7 dispositions sous forme
// de mini-schémas (le même composant que dans le menu « + Insérer » et dans le menu flottant de
// la rangée : une seule source de vérité pour les dispositions).
//
// Aucune fenêtre native : tout se passe dans le menu.
import { forwardRef, useCallback, useState } from "react";
import type { Editor } from "@tiptap/react";

import { ColumnsIcon } from "@/components/tiptap-icons/columns-icon"; // AJOUTÉ : l'icône de colonnes
import { ChevronDownIcon } from "@/components/tiptap-icons/chevron-down-icon";
import { useTiptapEditor } from "@/hooks/use-tiptap-editor";

import type { ButtonProps } from "@/components/tiptap-ui-primitive/button";
import { Button } from "@/components/tiptap-ui-primitive/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuGroup,
} from "@/components/tiptap-ui-primitive/dropdown-menu";

import { RowLayoutList } from "@/components/tiptap-ui/row-layout-picker/row-layout-picker";
import { findRowAt } from "@/components/tiptap-extension/row-extension";

export interface RowButtonProps extends Omit<ButtonProps, "type"> {
  editor?: Editor | null; // éditeur optionnel : sinon celui du contexte
  modal?: boolean; // menu modal ou non
}

export const RowButton = forwardRef<HTMLButtonElement, RowButtonProps>(
  ({ editor: providedEditor, modal = false, ...buttonProps }, ref) => {
    const { editor } = useTiptapEditor(providedEditor); // l'éditeur actif
    const [isOpen, setIsOpen] = useState(false); // le menu est-il ouvert ?

    // Clic sur une disposition : deux cas possibles.
    //   - le curseur est DANS une rangée -> on change sa disposition (le contenu est conservé) ;
    //   - sinon -> on insère une nouvelle rangée à la disposition choisie.
    const chooseLayout = useCallback(
      (spans: number[]) => {
        if (!editor) return;
        const insideRow = findRowAt(editor.state) !== null;
        if (insideRow) {
          editor.chain().focus().setRowLayout(spans).run(); // transformation sur place
        } else {
          editor.chain().focus().insertRow(spans).run(); // nouvelle rangée
        }
        setIsOpen(false); // le menu se referme : on voit le résultat tout de suite
      },
      [editor]
    );

    if (!editor) return null; // rien à afficher tant que l'éditeur n'est pas prêt

    return (
      <DropdownMenu modal={modal} open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            role="button"
            tabIndex={-1}
            aria-label="Rangée : choisir une disposition"
            tooltip="Rangée"
            {...buttonProps}
            ref={ref}
          >
            {/* L'icône de colonnes, puis le libellé, puis le chevron du menu */}
            <ColumnsIcon className="tiptap-button-icon" />
            <span className="tiptap-button-text">Rangée</span>
            <ChevronDownIcon className="tiptap-button-dropdown-small" />
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start">
          <DropdownMenuGroup>
            {/* onSelect annulé : le menu reste ouvert pendant qu'on choisit un schéma,
                sinon il se fermerait avant même que le clic sur une disposition compte. */}
            <DropdownMenuItem onSelect={(event) => event.preventDefault()} asChild>
              <div className="row-button-panel">
                {/* Titre court : on comprend qu'il s'agit de la structure de la rangée. */}
                <p className="row-menu-title">Disposition</p>
                <RowLayoutList onPick={chooseLayout} />
              </div>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
);

RowButton.displayName = "RowButton";

export default RowButton;
