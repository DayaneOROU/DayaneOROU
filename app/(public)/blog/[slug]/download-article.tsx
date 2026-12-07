"use client";

// AJOUTÉ : tout le fichier. Bouton « Télécharger l'article » de la page publique.
//
// Aucune bibliothèque : on ouvre l'impression du navigateur, où le visiteur choisit
// « Enregistrer au format PDF » (bureau) ou « Partager → Fichiers » (téléphone).
// L'apparence papier est réglée par le bloc @media print de styles/journal.css.
import { useCallback } from "react";

export default function DownloadArticle() {
  // window.print() est volontairement appelé dans un gestionnaire : rien ne s'exécute au rendu.
  const download = useCallback(() => {
    window.print();
  }, []);

  return (
    <button
      type="button"
      onClick={download}
      // no-print : masqué à l'impression (sinon le bouton apparaîtrait sur le PDF)
      className="no-print inline-flex items-center gap-2 rounded-full border border-[#e4dfd2] bg-white/70 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#6b6558] transition-colors hover:border-[#B45309] hover:text-[#B45309]"
      title="Enregistrer cet article en PDF"
    >
      {/* petite icône « téléchargement », dessinée sur place */}
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12" />
        <path d="M7 11l5 5 5-5" />
        <path d="M4 20h16" />
      </svg>
      Télécharger en PDF
    </button>
  );
}
