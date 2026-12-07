import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Caveat, DM_Sans, DM_Mono } from "next/font/google";
import { ArrowLeft } from "lucide-react";
import { getBlogBySlug } from "@/lib/actions/blogs";
import { toPublicHtml } from "@/lib/journal-html"; // AJOUTÉ : préparation du HTML (nettoyage + lecteurs vidéo)
import { memojiUrl } from "@/lib/memoji"; // AJOUTÉ : URL du Memoji d'en-tête
import DownloadArticle from "./download-article"; // AJOUTÉ : bouton « Télécharger en PDF"
import { headers } from "next/headers"; // AJOUTÉ : pour imprimer l'adresse de l'article
import "@/styles/journal.css";

// Les polices attendues par journal.css : manuscrite, corps de texte, mono
const caveat = Caveat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-hand",
  display: "swap",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});
const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

type Params = { slug: string };

// SEO : le titre et le résumé de l'article dans les balises meta
export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  const blog = await getBlogBySlug(slug).catch(() => null);
  if (!blog) return { title: "Article introuvable" };
  return {
    title: `${blog.title} — Dayane Orou`,
    description: blog.excerpt ?? undefined,
  };
}

// Temps de lecture : on retire le HTML, ~200 mots/minute, minimum 1
function readingMinutes(html: string | null) {
  const words = (html ?? "").replace(/<[^>]*>/g, " ").trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const blog = await getBlogBySlug(slug).catch(() => null);

  // Article absent ou non publié → page 404 du site
  if (!blog) notFound();

  const date = new Date(blog.created_at).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // AJOUTÉ : adresse publique de l'article, imprimée sur le PDF (le nom d'hôte vient de la requête,
  // il n'y a donc pas d'URL de site codée en dur).
  const host = (await headers()).get("host") ?? "portfolio";
  const articleUrl = `https://${host}/blog/${blog.slug}`;
  const currentYear = new Date().getFullYear(); // année du copyright, toujours juste

  return (
    <div
      className={`journal-page ${caveat.variable} ${dmSans.variable} ${dmMono.variable}`}
      style={{ ["--font-title" as string]: "var(--font-bebas), sans-serif" }}
    >
      {/* AJOUTÉ : filigrane du PDF. Invisible à l'écran (display:none), répété sur chaque page
          imprimée grâce à position:fixed. Dissuasif, pas une protection. */}
      <div className="print-watermark" aria-hidden="true">
        © {currentYear} Dayane OROU
      </div>

      <div className="mx-auto w-full max-w-3xl">
        {/* ── Retour ── */}
        <Link
          href="/blog"
          className="no-print inline-flex items-center gap-2 text-sm font-medium text-[#8a8175] transition-colors hover:text-[#B45309]"
        >
          <ArrowLeft size={15} />
          Tous les articles
        </Link>

        {/* AJOUTÉ : bandeau de tête du PDF (titre, auteur, adresse, copyright).
            Visible uniquement à l'impression, voir @media print dans journal.css. */}
        <div className="print-only print-masthead">
          <p className="print-masthead-owner">Dayane OROU · portfolio</p>
          <p className="print-masthead-url">{articleUrl}</p>
          <p className="print-masthead-legal">
            © {currentYear} Dayane OROU — usage personnel uniquement, reproduction interdite sans autorisation.
          </p>
        </div>

        {/* ── En-tête de l'article ── */}
        <header className="relative mt-8 mb-14">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-xl text-[#B45309]" style={{ fontFamily: "var(--font-hand), cursive" }}>
                {date} · {readingMinutes(blog.content)} min de lecture
              </p>
              {/* AJOUTÉ : téléchargement de l'article en PDF (masqué à l'impression) */}
              <div className="mt-3">
                <DownloadArticle />
              </div>
            </div>

            {/* AJOUTÉ : le Memoji d'en-tête, à place fixe à droite de la ligne de date.
                Il est DÉCORATIF (alt vide) et ne capte pas le clic. Id inconnu = image absente,
                jamais une erreur : la colonne ne stocke qu'un entier. */}
            {blog.header_memoji !== null && blog.header_memoji !== undefined && (
              <img
                className="header-memoji"
                src={memojiUrl(blog.header_memoji)}
                alt=""
                aria-hidden="true"
                draggable={false}
                loading="eager"
                decoding="async"
              />
            )}
          </div>

          <h1 className="mt-3 text-4xl font-extrabold leading-[1.1] tracking-tight text-[#1c1b19] sm:text-5xl"
              style={{ fontFamily: "var(--font-montserrat), sans-serif" }}>
            {blog.title}
          </h1>

          {blog.excerpt && (
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#6b6558]">
              {blog.excerpt}
            </p>
          )}

          {blog.project?.title && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-[#e4dfd2] bg-white/70 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#064E3B]">
              {blog.project.title}
            </p>
          )}

          {/* Vague dessinée qui sépare l'en-tête du texte */}
          <div
            className="mt-10 h-3 w-32"
            aria-hidden="true"
            style={{
              background:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='130' height='12' viewBox='0 0 130 12'%3E%3Cpath d='M2 7 Q 12 1 22 7 T 42 7 T 62 7 T 82 7 T 102 7 T 126 7' fill='none' stroke='%23D97706' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E\") no-repeat",
            }}
          />
        </header>

        {/* ── L'article : HTML produit par TipTap, stylé par journal.css ── */}
        <article
          className="journal"
          dangerouslySetInnerHTML={{ __html: toPublicHtml(blog.content) }}
        />

        {/* ── Signature ── */}
        <footer className="mt-20 border-t border-[#e4dfd2] pt-8 pb-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8a8175]">
            Écrit par
          </p>
          <p
            className="mt-1 inline-block text-4xl text-[#064E3B]"
            style={{
              fontFamily: "var(--font-hand), cursive",
              transform: "rotate(-2deg)",
            }}
          >
            Dayane Orou
          </p>
        </footer>

        {/* AJOUTÉ : bas de page du PDF (copyright + adresse). Visible seulement à l'impression. */}
        <div className="print-only print-footer">
          <p>
            © {currentYear} Dayane OROU — cet article vous est offert pour un usage personnel.
          </p>
          <p>{articleUrl}</p>
        </div>
      </div>
    </div>
  );
}
