import { LucideIcon } from "lucide-react";

type DashcardProps = {
  title: string;
  count: number;
  description: string;
  variant?: "default" | "orange" | "vert";
  icon?: LucideIcon; // optionnel : les usages existants marchent toujours
};

const ACCENT = {
  default: {
    chip: "bg-[#f1ede4] text-[#7a7264]",
    bar: "bg-[#d9d0c0]",
    count: "text-[#26211b]",
  },
  orange: {
    chip: "bg-[#d97706]/10 text-[#b45309]",
    bar: "bg-[#d97706]",
    count: "text-[#b45309]",
  },
  vert: {
    chip: "bg-[#277861]/10 text-[#277861]",
    bar: "bg-[#277861]",
    count: "text-[#1f624f]",
  },
} as const;

export default function Dashcard({
  title,
  count,
  description,
  variant = "default",
  icon: Icon,
}: DashcardProps) {
  const accent = ACCENT[variant] ?? ACCENT.default;

  return (
    <div className="dash-card dash-card-hover relative overflow-hidden p-5 sm:p-6">
      {/* Fine barre d'accent à gauche */}
      <span
        className={`absolute inset-y-0 left-0 w-1 ${accent.bar} opacity-70`}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8a8175]">
          {title}
        </p>
        {Icon && (
          <span className={`flex size-9 items-center justify-center rounded-xl ${accent.chip}`}>
            <Icon size={17} strokeWidth={2} />
          </span>
        )}
      </div>

      <p className={`mt-4 text-4xl font-bold tracking-tight tabular-nums ${accent.count}`}>
        {count}
      </p>

      <p className="mt-1.5 text-xs leading-relaxed text-[#8a8175]">{description}</p>
    </div>
  );
}
