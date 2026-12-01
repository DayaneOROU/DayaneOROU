import { Layers } from "lucide-react";

// Page placeholder : le fichier était vide, ce qui faisait échouer `next build`
// (TS2306 "not a module"). Remplace ce contenu par la vraie page Stacks.
export default function StacksPage() {
  return (
    <div className="admin-padding min-h-screen pb-16">
      <div className="mx-auto w-full max-w-7xl">
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#277861]">
          Compétences
        </p>
        <h1 className="font-inter text-4xl font-bold tracking-[-0.05em] sm:text-5xl">
          Stacks
        </h1>
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-300 bg-white/50 px-5 py-20 text-center">
          <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-[#277861]/10 text-[#277861]">
            <Layers size={26} />
          </div>
          <p className="mb-1 font-semibold text-[#2b2620]">Page en construction</p>
          <p className="max-w-xs text-sm leading-relaxed text-zinc-500">
            La gestion des stacks arrivera ici.
          </p>
        </div>
      </div>
    </div>
  );
}
