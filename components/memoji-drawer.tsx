"use client";

// AJOUTÉ : tout le fichier. Le tiroir « Memoji » de l'éditeur.
//
// Il monte depuis le bas de l'éditeur (pas une fenêtre modale : on continue d'écrire autour),
// se ferme par Échap ou par la croix, et reste ouvert après un choix.
import { useEffect } from "react";
import Link from "next/link";
import MemojiPicker from "@/components/memoji-picker";

type MemojiDrawerProps = {
  open: boolean; // tiroir ouvert ou rentré
  mode: "insert" | "replace"; // insérer un nouveau sticker, ou changer la pose d'un sticker
  onClose: () => void; // fermeture (croix, Échap, ou après un choix en mode « replace »)
  onPick: (id: number) => void; // Memoji choisi
};

export default function MemojiDrawer({ open, mode, onClose, onPick }: MemojiDrawerProps) {
  // Échap ferme le tiroir, même si le curseur est resté dans l'éditeur
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <div
      // absolute + bottom-0 : le tiroir est ancré au bas de l'éditeur (le parent est en relative).
      // pointer-events-none quand il est fermé : il ne bloque jamais un clic.
      className={`absolute inset-x-0 bottom-0 z-40 rounded-t-2xl border-t border-[#e4dfd2] bg-[#f8f4ea] shadow-[0_-14px_40px_-20px_rgba(28,27,25,0.45)] transition-transform duration-300 ease-out ${
        open ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
      // 40 % de la hauteur de l'écran, avec des bornes : un pourcentage de la hauteur du
      // conteneur ne marcherait pas, celui-ci ayant une hauteur « auto ».
      style={{ height: "clamp(200px, 40vh, 380px)" }}
      aria-hidden={!open}
      role="region"
      aria-label="Bibliothèque de Memoji"
    >
      {/* Barre du haut : titre, lien de gestion, fermeture */}
      <div className="flex items-center justify-between gap-3 border-b border-[#e4dfd2] px-4 py-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6b6558]">
          {mode === "replace" ? "Changer la pose du sticker" : "Choisir un Memoji"}
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/dayane/dashboard/memojis"
            className="text-xs font-medium text-[#B45309] underline-offset-2 hover:underline"
          >
            Gérer les Memoji
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le tiroir Memoji"
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#e4dfd2] bg-white text-[#6b6558] hover:bg-[#f2efe6]"
          >
            {/* petite croix, dessinée en SVG pour ne rien importer */}
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        </div>
      </div>

      {/* La grille : elle s'occupe du chargement, de la recherche et des erreurs */}
      <MemojiPicker onPick={onPick} className="h-[calc(100%-40px)]" autoFocusSearch={false} />
    </div>
  );
}
