"use client";

// AJOUTÉ : tout le fichier. Modale d'import de Memoji (glisser-déposer + sélecteur).
//
// Le travail se fait DANS LE NAVIGATEUR : redimensionnement (520 px de haut max), conversion
// en WebP qualité 0,92 en gardant la transparence, puis envoi dans le bucket « memoji ».
// Ordre imposé : d'abord la ligne en base (pour connaître l'id donc le nom NN.webp), ensuite
// le fichier. Si l'envoi échoue, la ligne créée est supprimée.
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { createMemojiRow, deleteMemojiRow } from "@/lib/actions/memojis";
import { invalidateMemojiCache } from "@/lib/memoji";

// Le bucket n'accepte que du WebP ; on garde 1 Mo de marge sous la limite du bucket.
const MAX_INPUT_BYTES = 2 * 1024 * 1024; // 2 Mo : refus au-delà
const MAX_HEIGHT = 520; // hauteur maximale après redimensionnement (le ratio est conservé)
const WEBP_QUALITY = 0.92;
const ACCEPTED = ["image/png", "image/webp", "image/jpeg"]; // JPEG accepté mais averti

// Damier de transparence (aucune image à charger : quatre dégradés suffisent)
const CHECKER_STYLE: React.CSSProperties = {
  backgroundColor: "#f6f3ea",
  backgroundImage:
    "linear-gradient(45deg,#e6e1d6 25%,transparent 25%),linear-gradient(-45deg,#e6e1d6 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#e6e1d6 75%),linear-gradient(-45deg,transparent 75%,#e6e1d6 75%)",
  backgroundSize: "12px 12px",
  backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
};

// Un fichier en attente d'import
type ImportItem = {
  key: string; // clé React stable (nom + date)
  file: File; // le fichier d'origine
  label: string; // libellé (par défaut : nom sans extension)
  previewUrl: string; // aperçu local (URL d'objet)
  status: "pending" | "working" | "done" | "error"; // avancement
  message?: string; // raison de l'échec, ou avertissement (JPEG)
};

export default function ImportMemojis({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null); // le champ de fichier caché
  const [items, setItems] = useState<ImportItem[]>([]); // les fichiers choisis
  const [dragging, setDragging] = useState(false); // survol de la zone de dépôt
  const [importing, setImporting] = useState(false); // import en cours
  const [summary, setSummary] = useState<string | null>(null); // résumé final

  // --- Fermeture de la modale ----------------------------------------------
  // Échap ferme, sauf pendant un import (on ne coupe pas un envoi en cours).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !importing) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [importing, onClose]);

  // Le reste de la page ne défile plus pendant que la modale est ouverte.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous; // on rend la main proprement
    };
  }, []);

  // Ajoute des fichiers à la liste, en refusant ceux qui ne conviennent pas
  const addFiles = useCallback((files: FileList | File[]) => {
    const added: ImportItem[] = [];
    for (const file of Array.from(files)) {
      // Type : PNG, WebP ou JPEG (le JPEG est accepté mais prévenu : aucun fond transparent)
      if (!ACCEPTED.includes(file.type)) continue; // ignoré silencieusement : mauvais type
      if (file.size > MAX_INPUT_BYTES) continue; // trop lourd : ignoré (on le dira plus bas)

      added.push({
        key: `${file.name}-${file.lastModified}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        // Libellé par défaut : le nom du fichier sans son extension
        label: file.name.replace(/\.[^.]+$/, "").slice(0, 60),
        previewUrl: URL.createObjectURL(file),
        status: "pending",
        // Avertissement JPEG : pas de transparence, donc un rectangle blanc autour du visage
        message: file.type === "image/jpeg" ? "JPEG : pas de transparence" : undefined,
      });
    }
    setItems((current) => [...current, ...added]);
  }, []);

  // Retire un fichier de la liste (et libère son aperçu)
  const removeItem = useCallback((key: string) => {
    setItems((current) => {
      const target = current.find((item) => item.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return current.filter((item) => item.key !== key);
    });
  }, []);

  // Redimensionne (hauteur max 520 px, ratio conservé) et encode en WebP.
  // Renvoie le blob WebP et les dimensions finales.
  const toWebp = useCallback(async (file: File): Promise<{ blob: Blob; w: number; h: number }> => {
    const bitmap = await createImageBitmap(file); // décode l'image en mémoire
    const scale = Math.min(1, MAX_HEIGHT / bitmap.height); // jamais d'agrandissement
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      throw new Error("Canvas indisponible dans ce navigateur.");
    }
    // Le canvas est transparent par défaut : le fond du PNG/WebP est donc conservé.
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close(); // libère la mémoire

    // Encodage WebP qualité 0,92 : c'est le seul format accepté par le bucket
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", WEBP_QUALITY));
    if (!blob) throw new Error("Encodage impossible (image trop grande ?).");
    if (blob.type !== "image/webp") {
      // Certains navigateurs renvoient du PNG en silence : on refuse clairement
      throw new Error("Ce navigateur ne produit pas de WebP. Essayez Chrome, Edge ou Firefox récent.");
    }
    return { blob, w, h };
  }, []);

  // Import de tous les fichiers en attente
  const handleImport = useCallback(async () => {
    const pending = items.filter((item) => item.status === "pending");
    if (pending.length === 0) return;

    setImporting(true);
    setSummary(null);
    let ok = 0; // réussis
    let failed = 0; // échoués
    let firstError = ""; // première raison d'échec, pour le résumé

    const supabase = createBrowserSupabase();

    for (const item of pending) {
      // On marque l'élément « en cours »
      setItems((current) => current.map((it) => (it.key === item.key ? { ...it, status: "working" } : it)));

      try {
        // 1. Redimensionnement + WebP
        const { blob, w, h } = await toWebp(item.file);

        // 2. La ligne en base : on a besoin de l'id AVANT l'envoi (nom de fichier NN.webp)
        const created = await createMemojiRow({ label: item.label, w, h });
        if (created.error || !created.id) throw new Error(created.error ?? "Création impossible.");

        // 3. L'envoi du fichier à la racine du bucket, nommé d'après l'id
        const fileName = `${String(created.id).padStart(2, "0")}.webp`;
        const { error: uploadError } = await supabase.storage.from("memoji").upload(fileName, blob, {
          upsert: false, // jamais d'écrasement : un id n'est jamais réutilisé
          contentType: "image/webp",
          cacheControl: "31536000", // un an : le fichier d'un id ne change jamais
        });

        if (uploadError) {
          // 4. Envoi raté : on annule la ligne pour ne pas laisser un Memoji fantôme
          await deleteMemojiRow(created.id);
          throw new Error(uploadError.message);
        }

        ok += 1;
        setItems((current) => current.map((it) => (it.key === item.key ? { ...it, status: "done", message: undefined } : it)));
      } catch (caught) {
        failed += 1;
        const reason = caught instanceof Error ? caught.message : "échec inconnu";
        if (!firstError) firstError = reason;
        setItems((current) => current.map((it) => (it.key === item.key ? { ...it, status: "error", message: reason } : it)));
      }
    }

    // Résumé demandé : « 3 importés, 1 échec : raison »
    const parts = [`${ok} importé${ok > 1 ? "s" : ""}`];
    if (failed > 0) parts.push(`${failed} échec${failed > 1 ? "s" : ""} : ${firstError}`);
    setSummary(parts.join(", "));

    setImporting(false);
    invalidateMemojiCache(); // le tiroir de l'éditeur verra les nouveaux Memoji
    router.refresh(); // la page d'administration recharge la liste
  }, [items, router, toWebp]);

  const pendingCount = items.filter((item) => item.status === "pending").length; // restant à importer

  return (
    // --- Le voile sombre ------------------------------------------------------
    // position fixed : la modale couvre l'écran quel que soit l'endroit d'où elle est ouverte.
    // Un clic sur le voile ferme (sauf pendant un import).
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#1c1b19]/45 p-4 backdrop-blur-sm sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-memoji-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !importing) onClose(); // clic hors de la carte
      }}
    >
      {/* --- La carte --------------------------------------------------------- */}
      <div className="my-auto w-full max-w-3xl rounded-2xl border border-[#e4dfd2] bg-[#f8f4ea] shadow-[0_30px_80px_-30px_rgba(28,27,25,0.6)]">
        {/* En-tête : titre + croix de fermeture */}
        <div className="flex items-start justify-between gap-4 border-b border-[#e4dfd2] px-5 py-4">
          <div>
            <h2 id="import-memoji-title" className="text-lg font-bold text-[#1c1b19]">
              Importer des Memoji
            </h2>
            <p className="mt-0.5 text-xs text-[#8a8175]">
              PNG ou WebP à fond transparent, 2 Mo maximum par fichier. Hauteur ramenée à 520 px et
              conversion en WebP.
            </p>
          </div>
          <button
            type="button"
            onClick={() => !importing && onClose()}
            disabled={importing}
            aria-label="Fermer la fenêtre d'import"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e4dfd2] bg-white text-[#6b6558] hover:bg-[#f2efe6] disabled:opacity-40"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2 2l8 8M10 2l-8 8" />
            </svg>
          </button>
        </div>

        {/* Corps : dépôt, aperçus */}
        <div className="max-h-[60vh] overflow-y-auto px-5 py-4">
          {/* Zone de dépôt + sélecteur */}
          <div
            onDragOver={(event) => {
              event.preventDefault(); // indispensable pour autoriser le dépôt
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              addFiles(event.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors ${
              dragging ? "border-[#B45309] bg-white" : "border-[#d8d2c4] bg-white/60"
            }`}
          >
            <p className="text-sm text-[#3f3a33]">Glissez vos fichiers ici</p>
            <p className="text-xs text-[#8a8175]">ou</p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-1 rounded-lg border border-[#e4dfd2] bg-white px-3 py-1.5 text-xs font-semibold text-[#1c1b19] hover:bg-[#f2efe6]"
            >
              Choisir des fichiers
            </button>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/webp,image/jpeg"
              multiple
              onChange={(event) => {
                if (event.target.files) addFiles(event.target.files);
                event.target.value = ""; // permet de rechoisir le même fichier
              }}
              className="hidden"
            />
          </div>

          {/* Aperçus : damier + champ libellé */}
          {items.length > 0 && (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {items.map((item) => (
                <li key={item.key} className="rounded-xl border border-[#e4dfd2] bg-white p-2">
                  <div className="relative flex h-24 items-center justify-center rounded-lg" style={CHECKER_STYLE}>
                    {/* Aperçu local du fichier choisi */}
                    <img src={item.previewUrl} alt="" className="max-h-full max-w-full object-contain" />
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      aria-label="Retirer ce fichier"
                      className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-white/90 text-[#6b6558] shadow hover:text-red-600"
                    >
                      ×
                    </button>
                  </div>
                  <input
                    value={item.label}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((it) => (it.key === item.key ? { ...it, label: event.target.value } : it))
                      )
                    }
                    disabled={item.status === "done" || item.status === "working"}
                    aria-label="Libellé du Memoji"
                    className="mt-2 w-full rounded-lg border border-[#e4dfd2] px-2 py-1 text-xs text-[#1c1b19] focus:border-[#B45309] focus:outline-none disabled:bg-[#f2efe6]"
                  />
                  {/* État de chaque fichier */}
                  {item.status === "working" && <p className="mt-1 text-[11px] text-[#B45309]">Envoi…</p>}
                  {item.status === "done" && <p className="mt-1 text-[11px] text-emerald-700">Importé ✓</p>}
                  {item.status === "error" && <p className="mt-1 text-[11px] text-red-600">{item.message}</p>}
                  {item.status === "pending" && item.message && (
                    <p className="mt-1 text-[11px] text-amber-700">{item.message}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Pied : résumé + actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e4dfd2] px-5 py-3">
          <p className="text-xs text-[#6b6558]">
            {summary ?? (items.length === 0 ? "Aucun fichier choisi" : `${pendingCount} fichier(s) prêt(s)`)}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => !importing && onClose()}
              disabled={importing}
              className="rounded-lg px-3 py-1.5 text-sm text-[#6b6558] hover:bg-[#f2efe6] disabled:opacity-40"
            >
              Fermer
            </button>
            <button
              type="button"
              onClick={handleImport}
              disabled={importing || pendingCount === 0}
              className="rounded-lg bg-[#B45309] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#96450a] disabled:opacity-50"
            >
              {importing ? "Import en cours…" : "Importer"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
