"use client";

// AJOUTÉ : tout le fichier. Le panneau « Memoji » de la colonne de droite du formulaire.
//
// Remplace l'ancien tiroir ancré en bas de l'éditeur : il fallait défiler jusqu'en bas de la
// page pour choisir un Memoji. Ici, le panneau vit dans la colonne des réglages, donc toujours
// visible à côté de la feuille, et il reste ouvert pour en poser plusieurs à la suite.
import Link from "next/link";
import MemojiPicker from "@/components/memoji-picker";

type MemojiPanelProps = {
  mode: "insert" | "replace"; // insérer un nouveau sticker, ou changer la pose d'un sticker
  onClose: () => void; // fermeture du panneau
  onPick: (id: number) => void; // Memoji choisi
};

export default function MemojiPanel({ mode, onClose, onPick }: MemojiPanelProps) {
  return (
    <div className="rounded-lg border border-neutral-200 bg-white">
      {/* En-tête : rôle du panneau + lien de gestion + fermeture */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 px-3 py-2">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
          {mode === "replace" ? "Changer la pose" : "Insérer un Memoji"}
        </p>
        <div className="flex items-center gap-2">
          <Link
            href="/dayane/dashboard/memojis"
            className="text-[11px] font-medium text-[#B45309] underline-offset-2 hover:underline"
          >
            Gérer
          </Link>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la liste des Memoji"
            className="flex h-6 w-6 items-center justify-center rounded-md border border-neutral-200 text-neutral-500 hover:bg-neutral-100"
          >
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        </div>
      </div>

      {/* La grille : chargement, recherche et erreurs sont gérés par MemojiPicker */}
      <MemojiPicker onPick={onPick} className="max-h-80" autoFocusSearch={false} />
    </div>
  );
}
