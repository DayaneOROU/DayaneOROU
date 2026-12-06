"use client";

// AJOUTÉ : tout le fichier. La page d'administration de la bibliothèque de Memoji.
//
// Deux onglets : les actifs (ceux que propose le tiroir de l'éditeur) et les retirés
// (archived_at renseigné — ils restent affichés dans les articles qui les utilisent).
// Aucune mutation ici ne peut casser un article : on ne supprime définitivement que si l'usage est nul.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { archiveMemoji, deleteMemojiPermanently, renameMemoji, restoreMemoji, type MemojiUsage } from "@/lib/actions/memojis";
import { invalidateMemojiCache, memojiUrl, type Memoji } from "@/lib/memoji";
import ImportMemojis from "./import-memojis";

// Damier de transparence, pour voir le contour réel d'un Memoji
const CHECKER_STYLE: React.CSSProperties = {
  backgroundColor: "#f6f3ea",
  backgroundImage:
    "linear-gradient(45deg,#e6e1d6 25%,transparent 25%),linear-gradient(-45deg,#e6e1d6 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e6e1d6 75%),linear-gradient(-45deg,transparent 75%,#e6e1d6 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
};

type MemojiAdminProps = {
  memojis: Memoji[]; // toute la bibliothèque
  usage: MemojiUsage; // { id: { count, blogs } }
};

export default function MemojiAdmin({ memojis, usage }: MemojiAdminProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"active" | "archived">("active"); // onglet courant
  const [query, setQuery] = useState(""); // recherche sur les libellés
  const [isImportOpen, setIsImportOpen] = useState(false); // panneau d'import
  const [renamingId, setRenamingId] = useState<number | null>(null); // libellé en cours d'édition
  const [renameValue, setRenameValue] = useState(""); // valeur du champ d'édition
  const [openUsageId, setOpenUsageId] = useState<number | null>(null); // badge déplié
  const [busyId, setBusyId] = useState<number | null>(null); // action en cours sur un Memoji
  const [error, setError] = useState<string | null>(null); // message d'erreur global

  const active = memojis.filter((memoji) => !memoji.archived_at); // non retirés
  const archived = memojis.filter((memoji) => memoji.archived_at); // retirés
  const current = tab === "active" ? active : archived;

  // Filtrage de la recherche (libellé, insensible à la casse)
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return current;
    return current.filter((memoji) => memoji.label.toLowerCase().includes(needle));
  }, [current, query]);

  // Exécute une action serveur en gérant le verrou et l'erreur
  const run = async (id: number, action: () => Promise<{ error: string | null }>) => {
    setBusyId(id);
    setError(null);
    const result = await action();
    setBusyId(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    invalidateMemojiCache(); // le tiroir de l'éditeur verra le changement
    router.refresh(); // la page recharge la liste (les Server Actions revalident déjà le chemin)
  };

  // Valider le renommage (Entrée). Échap annule, sans rien envoyer.
  const commitRename = async (id: number) => {
    const label = renameValue.trim();
    setRenamingId(null);
    if (!label) return; // libellé vide : on abandonne simplement
    await run(id, () => renameMemoji(id, label));
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-6 pb-16 pt-32">
      {/* ── En-tête ── */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-neutral-900">Memoji</h1>
          <p className="mt-1 text-sm text-neutral-500">{active.length} Memoji actifs</p>
        </div>
        <button
          type="button"
          onClick={() => setIsImportOpen((open) => !open)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-orange-600"
        >
          Importer des Memoji
        </button>
      </div>

      {/* Panneau d'import (glisser-déposer + sélecteur) */}
      {isImportOpen && (
        <div className="mb-8">
          <ImportMemojis onClose={() => setIsImportOpen(false)} />
        </div>
      )}

      {/* ── Recherche + onglets ── */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1 rounded-xl border border-neutral-200 bg-[#EEEDE7] p-1">
          {[
            { key: "active" as const, label: `Actifs (${active.length})` },
            { key: "archived" as const, label: `Retirés (${archived.length})` },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                setOpenUsageId(null);
              }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                tab === item.key ? "bg-white text-neutral-900 shadow-sm" : "text-neutral-500 hover:text-neutral-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Rechercher un libellé…"
          aria-label="Rechercher un Memoji"
          className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 sm:w-64"
        />
      </div>

      {error && <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {/* ── Grille ── */}
      {visible.length === 0 ? (
        <p className="rounded-xl border border-dashed border-neutral-300 p-10 text-center text-sm text-neutral-500">
          {tab === "active" ? "Aucun Memoji actif. Utilisez « Importer des Memoji »." : "Aucun Memoji retiré."}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((memoji) => {
            const used = usage[memoji.id]?.count ?? 0; // nombre d'articles qui l'utilisent
            const blogs = usage[memoji.id]?.blogs ?? [];
            const isRenaming = renamingId === memoji.id; // libellé en cours d'édition

            return (
              <li key={memoji.id} className="rounded-2xl border border-neutral-200 bg-[#EEEDE7] p-2.5 shadow-sm">
                {/* Image sur damier + surcouche d'actions au survol */}
                <div className="group relative flex h-28 items-center justify-center rounded-xl" style={CHECKER_STYLE}>
                  <img
                    src={memojiUrl(memoji.id)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="max-h-full max-w-full object-contain"
                  />

                  {/* Sur ordinateur : surcouche au survol. Sur tactile : bouton « ... » plus bas. */}
                  <div className="absolute inset-0 hidden items-center justify-center gap-1 rounded-xl bg-[#1c1b19]/45 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 sm:flex">
                    {tab === "active" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(memoji.id);
                            setRenameValue(memoji.label);
                          }}
                          className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-neutral-800 hover:bg-[#f2efe6]"
                        >
                          Renommer
                        </button>
                        <button
                          type="button"
                          disabled={busyId === memoji.id}
                          onClick={() => {
                            // Message de confirmation demandé, mot pour mot
                            const ok = window.confirm(
                              `Ce Memoji disparaît de la bibliothèque mais reste affiché dans les ${used} article(s) qui l'utilisent.`
                            );
                            if (ok) run(memoji.id, () => archiveMemoji(memoji.id));
                          }}
                          className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                        >
                          Retirer
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={busyId === memoji.id}
                          onClick={() => run(memoji.id, () => restoreMemoji(memoji.id))}
                          className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-neutral-800 hover:bg-[#f2efe6] disabled:opacity-50"
                        >
                          Restaurer
                        </button>
                        <button
                          type="button"
                          disabled={busyId === memoji.id || used > 0}
                          title={used > 0 ? `Utilisé dans ${used} article(s)` : "Supprimer définitivement"}
                          onClick={() => {
                            if (window.confirm(`Supprimer définitivement le Memoji « ${memoji.label} » ? Cette action est irréversible.`)) {
                              run(memoji.id, () => deleteMemojiPermanently(memoji.id));
                            }
                          }}
                          className="rounded-lg bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Supprimer
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Libellé (éditable sur place) */}
                {isRenaming ? (
                  <input
                    autoFocus
                    value={renameValue}
                    onChange={(event) => setRenameValue(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") commitRename(memoji.id); // Entrée valide
                      if (event.key === "Escape") setRenamingId(null); // Échap annule
                    }}
                    onBlur={() => commitRename(memoji.id)} // clic ailleurs : on valide aussi
                    aria-label="Nouveau libellé"
                    className="mt-2 w-full rounded-lg border border-orange-500 px-2 py-1 text-xs text-neutral-900 focus:outline-none"
                  />
                ) : (
                  <div className="mt-2 flex items-start justify-between gap-1">
                    <p className="line-clamp-2 min-w-0 text-xs font-medium text-neutral-800" title={`#${memoji.id} · ${memoji.w}×${memoji.h}`}>
                      {memoji.label}
                    </p>
                    {/* Bouton « ... » pour les écrans tactiles (pas de survol) */}
                    <button
                      type="button"
                      aria-label="Actions"
                      onClick={() => setOpenUsageId(openUsageId === memoji.id ? null : memoji.id)}
                      className="shrink-0 rounded px-1 text-xs text-neutral-500 hover:bg-white sm:hidden"
                    >
                      …
                    </button>
                  </div>
                )}

                {/* Actions tactiles : mêmes commandes que la surcouche */}
                <div
                  className={`mt-1 flex-wrap gap-1 sm:hidden ${openUsageId === memoji.id ? "flex" : "hidden"}`}
                >
                  {tab === "active" ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setRenamingId(memoji.id);
                          setRenameValue(memoji.label);
                        }}
                        className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[11px]"
                      >
                        Renommer
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const ok = window.confirm(
                            `Ce Memoji disparaît de la bibliothèque mais reste affiché dans les ${used} article(s) qui l'utilisent.`
                          );
                          if (ok) run(memoji.id, () => archiveMemoji(memoji.id));
                        }}
                        className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[11px] text-red-700"
                      >
                        Retirer
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => run(memoji.id, () => restoreMemoji(memoji.id))}
                        className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[11px]"
                      >
                        Restaurer
                      </button>
                      <button
                        type="button"
                        disabled={used > 0}
                        className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[11px] text-red-700 disabled:opacity-40"
                        onClick={() => {
                          if (window.confirm(`Supprimer définitivement le Memoji « ${memoji.label} » ?`)) {
                            run(memoji.id, () => deleteMemojiPermanently(memoji.id));
                          }
                        }}
                      >
                        Supprimer
                      </button>
                    </>
                  )}
                </div>

                {/* Badge d'usage : un clic liste les articles concernés */}
                {used > 0 ? (
                  <button
                    type="button"
                    onClick={() => setOpenUsageId(openUsageId === memoji.id ? null : memoji.id)}
                    className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-[#064E3B]"
                  >
                    Utilisé dans {used} article(s)
                  </button>
                ) : (
                  <p className="mt-1 text-[11px] text-neutral-400">Jamais utilisé</p>
                )}

                {/* Liste dépliée des articles qui utilisent ce Memoji */}
                {openUsageId === memoji.id && blogs.length > 0 && (
                  <ul className="mt-1 space-y-0.5 rounded-lg bg-white p-2 text-[11px]">
                    {blogs.map((blog) => (
                      <li key={blog.id}>
                        <Link
                          href={`/dayane/dashboard/blogs/${blog.id}`}
                          className="text-[#B45309] underline-offset-2 hover:underline"
                        >
                          {blog.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
