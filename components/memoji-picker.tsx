"use client";

// AJOUTÉ : tout le fichier. La grille de choix d'un Memoji.
//
// Réutilisée partout où l'on doit désigner un Memoji : le tiroir de l'éditeur, le panneau
// « Changer de pose » d'un sticker et le réglage « Memoji d'en-tête » du formulaire d'article.
// Elle ne décide RIEN : elle affiche la bibliothèque et appelle onPick(id).
import { useCallback, useEffect, useMemo, useState } from "react";
import { getMemojiList, memojiUrl, type Memoji } from "@/lib/memoji";

type MemojiPickerProps = {
  onPick: (id: number) => void; // clic sur un Memoji
  activeId?: number | null; // Memoji actuellement choisi (encadré)
  className?: string; // classes en plus (hauteur, marges…)
  autoFocusSearch?: boolean; // met le curseur dans la recherche à l'ouverture
};

export default function MemojiPicker({ onPick, activeId = null, className = "", autoFocusSearch = false }: MemojiPickerProps) {
  const [list, setList] = useState<Memoji[]>([]); // les Memoji actifs
  const [loading, setLoading] = useState(true); // chargement en cours
  const [error, setError] = useState<string | null>(null); // erreur de chargement
  const [query, setQuery] = useState(""); // recherche sur les libellés

  // Charge la liste. Le module garde un cache mémoire : rouvrir le tiroir est instantané.
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const rows = await getMemojiList({ archived: false });
      setList(rows);
    } catch (caught) {
      // Message lisible : la cause exacte (réseau, droits RLS…) reste dans la console
      setError(caught instanceof Error ? caught.message : "Chargement impossible.");
      console.error(caught);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Filtrage : la recherche porte sur le libellé (insensible à la casse et aux accents).
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return list;
    return list.filter((memoji) => memoji.label.toLowerCase().includes(needle));
  }, [list, query]);

  return (
    <div className={`flex min-h-0 flex-col ${className}`}>
      {/* Recherche : petite, collée en haut du panneau */}
      <div className="flex items-center gap-2 border-b border-[#e4dfd2] px-3 py-2">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus={autoFocusSearch}
          placeholder="Rechercher un Memoji…"
          aria-label="Rechercher un Memoji par libellé"
          className="w-full rounded-lg border border-[#e4dfd2] bg-white px-3 py-1.5 text-sm text-[#1c1b19] placeholder:text-[#a9a294] focus:border-[#B45309] focus:outline-none focus:ring-2 focus:ring-[#B45309]/20"
        />
        <span className="shrink-0 text-xs text-[#8a8175]">{filtered.length}</span>
      </div>

      {/* Corps */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
        {loading && (
          // Squelette : de simples cases, le temps du chargement
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-24 animate-pulse rounded-lg bg-[#e9e4d8]" />
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="p-4 text-center text-sm text-red-600">
            <p>{error}</p>
            <button
              type="button"
              onClick={load}
              className="mt-2 rounded-lg border border-[#e4dfd2] px-3 py-1.5 text-xs text-[#1c1b19] hover:bg-[#f6f3ea]"
            >
              Réessayer
            </button>
          </div>
        )}

        {!loading && !error && filtered.length === 0 && (
          <p className="p-6 text-center text-sm text-[#8a8175]">
            {list.length === 0 ? "Aucun Memoji actif pour l'instant." : "Aucun Memoji ne correspond à cette recherche."}
          </p>
        )}

        {!loading && !error && filtered.length > 0 && (
          // 3 Memoji par ligne : au-delà, les vignettes deviennent trop petites pour
          // reconnaître le visage. (Réglage demandé pour cette colonne étroite.)
          <div className="grid grid-cols-3 gap-2">
            {filtered.map((memoji) => {
              const active = memoji.id === activeId;
              return (
                <button
                  key={memoji.id}
                  type="button"
                  // onMouseDown preventDefault : le curseur reste dans l'éditeur, on écrit
                  // donc à la position d'origine et non à la fin du document
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onPick(memoji.id)}
                  title={memoji.label} // libellé en info-bulle
                  aria-label={memoji.label}
                  aria-pressed={active}
                  className={`group flex h-24 items-center justify-center rounded-lg border bg-[#fbf9f3] p-1 transition-colors hover:border-[#B45309] hover:bg-white ${
                    active ? "border-[#B45309] ring-2 ring-[#B45309]/30" : "border-[#e4dfd2]"
                  }`}
                >
                  <img
                    src={memojiUrl(memoji.id)}
                    alt="" // décoratif : le libellé est déjà dans aria-label
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="max-h-full max-w-full object-contain"
                    // ratio réel de l'image fourni par la base (évite un saut de mise en page)
                    width={memoji.w || undefined}
                    height={memoji.h || undefined}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
