import type { Metadata } from "next";
import Link from "next/link";
import { DM_Sans, Caveat } from "next/font/google";
import { getBlogs } from "@/lib/actions/blogs";

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});
const caveat = Caveat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Blog — Dayane Orou",
  description: "Articles et retours d'expérience de Dayane Orou.",
};

// Extrait lisible depuis le HTML TipTap
function excerpt(html: string | null) {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function readingMinutes(html: string | null) {
  const words = (html ?? "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export default async function BlogListPage() {
  // On ne garde que les articles publiés (la liste dashboard, elle, montre tout)
  const all = await getBlogs().catch(() => []);
  const blogs = all.filter((b) => b.published);

  return (
    <div className={`min-h-screen bg-[#F8F4EA] pb-28 pt-36 ${dmSans.variable} ${caveat.variable}`}>
      <div className="mx-auto w-full max-w-5xl px-6">
        {/* ── En-tête ── */}
        <header className="mb-16">
          <p
            className="text-2xl text-[#B45309]"
            style={{ fontFamily: "var(--font-hand), cursive", transform: "rotate(-1.5deg)" }}
          >
            Journal de bord
          </p>
          <h1
            className="mt-1 text-5xl font-extrabold tracking-tight text-[#1c1b19] sm:text-6xl"
            style={{ fontFamily: "var(--font-montserrat), sans-serif" }}
          >
            Le blog
          </h1>
          <p className="mt-3 max-w-md text-[#6b6558]">
            Ce que j&apos;apprends, ce que je casse, ce que je répare — écrit au
            fil des projets.
          </p>
        </header>

        {/* ── Liste ── */}
        {blogs.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#ddd4c4] px-6 py-16 text-center text-[#8a8175]">
            Le premier article arrive bientôt.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 gap-y-14 sm:grid-cols-2">
            {blogs.map((blog, i) => {
              // Chaque carte penche légèrement, alterné gauche/droite : posé à la main, pas aligné au laser
              const tilt = i % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.5deg]";
              return (
                <Link
                  key={blog.id}
                  href={`/blog/${blog.slug}`}
                  className={`group relative block ${tilt} transition-transform duration-300 hover:rotate-0 hover:scale-[1.02]`}
                >
                  {/* Morceau de scotch en haut de la carte */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-3 left-1/2 z-10 h-7 w-24 -translate-x-1/2 rotate-[-2deg] bg-[#E7D49C]/85 shadow-sm"
                  />

                  <article className="overflow-hidden rounded-xl border border-[#e4dfd2] bg-white shadow-[0_18px_36px_-18px_rgba(28,27,25,0.35)]">
                    {/* Couverture, ou papier kraft si absente */}
                    <div className="h-44 overflow-hidden bg-[#f1ece2]">
                      {blog.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={blog.cover_url}
                          alt={blog.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#f4efe5] to-[#e5ddce]">
                          <span
                            className="text-3xl text-[#cfc4ae]"
                            style={{ fontFamily: "var(--font-hand), cursive" }}
                          >
                            {blog.title.slice(0, 2)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-5">
                      <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#8a8175]">
                        {new Date(blog.created_at).toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}{" "}
                        · {readingMinutes(blog.content)} min
                      </p>

                      <h2 className="mt-2 line-clamp-2 text-lg font-bold leading-snug text-[#1c1b19]">
                        {blog.title}
                      </h2>

                      <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#6b6558]">
                        {excerpt(blog.content)}
                      </p>

                      <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#064E3B] transition-all group-hover:gap-2.5">
                        Lire
                        <span aria-hidden="true">→</span>
                      </span>
                    </div>
                  </article>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
