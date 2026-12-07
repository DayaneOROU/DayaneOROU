"use client";

import { useEffect } from "react";

// AJOUTÉ : interrupteur unique du mode sombre global.
// false = le site reste clair, quoi que fasse le système d'exploitation du visiteur.
// Pour revenir au mode sombre plus tard : passer à true ET remonter <ThemeWatcher /> dans
// app/layout.tsx et app/(public)/layout.tsx, puis remettre <ThemeToggle /> dans la barre
// d'outils de simple-editor.tsx.
const DARK_MODE_ENABLED = false;

export default function ThemeWatcher() {
  useEffect(() => {
    // Mode sombre désactivé : on retire même une éventuelle classe laissée par une session
    // précédente, sinon le site resterait sombre jusqu'au rechargement complet.
    if (!DARK_MODE_ENABLED) {
      document.documentElement.classList.remove("dark");
      return;
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");

    function applyMode(e: MediaQueryListEvent | MediaQueryList) {
      if (e.matches) {
        document.documentElement.classList.add("dark");
      } else {
        document.documentElement.classList.remove("dark");
      }
    }

    applyMode(media);
    media.addEventListener("change", applyMode);

    return () => media.removeEventListener("change", applyMode);
  }, []);

  return null;
}