import Dashcard from "@/components/dashcard";
import { getBlogs } from "@/lib/actions/blogs";
import { Plus, ListFilter, ExternalLink, FileText, Search } from "lucide-react";
import Link from "next/link";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("fr-FR", {
    month: "short",
    year: "numeric",
  });
}

// Le contenu est du HTML TipTap : on retire les balises pour fabriquer un extrait lisible
function excerpt(html: string | null) {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default async function BlogsPage() {
  let blogs: Awaited<ReturnType<typeof getBlogs>> = [];
  try {
    blogs = await getBlogs();
  } catch (error) {
    console.error(error);
    return (
      <p className="p-5 text-sm text-red-400 sm:p-8">
        Erreur de chargement des articles.
      </p>
    );
  }

  const total = blogs.length;
  const published = blogs.filter((b) => b.published).length;
  const drafts = total - published;

  return (
    <div className="admin-padding min-h-screen pb-16">
      <div className="mx-auto w-full max-w-7xl">
        {/* ── En-tête ── */}
        <div className="mb-8 flex flex-col gap-5 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="dash-eyebrow mb-2">Contenu</p>
            <h1 className="dash-h1 text-4xl sm:text-5xl lg:text-6xl">Blogs</h1>
            <p className="dash-sub mt-2 max-w-md">
              Rédigez et gérez les articles de votre portfolio.
            </p>
          </div>

          <Link href="/dayane/dashboard/blogs/add" className="dash-btn-primary w-full sm:w-auto">
            <Plus size={18} strokeWidth={2.2} />
            Nouvel article
          </Link>
        </div>

        {/* ── Stats rapides ── */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:mb-10">
          <Dashcard title="Total" count={total} description="articles" variant="default" icon={FileText} />
          <Dashcard title="Publiés" count={published} description="visibles sur le portfolio" variant="vert" icon={ExternalLink} />
          <Dashcard title="Brouillons" count={drafts} description="non publiés" variant="orange" icon={ListFilter} />
        </div>

        {/* ── Barre filtres ── */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a89e8e]"
            />
            <input
              type="text"
              placeholder="Rechercher un article..."
              className="dash-input pl-10"
            />
          </div>

          <button className="dash-btn-ghost w-full sm:w-auto">
            <ListFilter size={16} />
            Trier
          </button>
        </div>

        {/* ── Grille articles ── */}
        {blogs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#ddd4c4] bg-[#fffdf9]/60 px-5 py-20 text-center sm:py-24">
            <div className="dash-icon-chip mb-5 size-14">
              <FileText size={26} />
            </div>
            <p className="mb-1 font-semibold text-[#26211b]">Aucun article pour l&apos;instant</p>
            <p className="mb-6 max-w-xs text-sm leading-relaxed text-[#8a8175]">
              Rédigez votre premier article pour le faire apparaître ici.
            </p>
            <Link href="/dayane/dashboard/blogs/add" className="dash-btn-primary">
              <Plus size={16} />
              Nouvel article
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {blogs.map((blog) => (
              <div
                key={blog.id}
                className="dash-card dash-card-hover group overflow-hidden"
              >
                {/* Couverture — fallback si cover_url est vide */}
                <div className="relative h-40 overflow-hidden bg-[#efe9de] sm:h-44">
                  {blog.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={blog.cover_url}
                      alt={blog.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#f1ece2] to-[#e5ddce]">
                      <FileText size={30} className="text-[#cfc4ae]" />
                    </div>
                  )}

                  <span
                    className={`dash-badge absolute right-3 top-3 backdrop-blur-md ${
                      blog.published ? "dash-badge-green" : "dash-badge-neutral"
                    }`}
                  >
                    {blog.published ? "Publié" : "Brouillon"}
                  </span>
                </div>

                {/* Contenu de la carte */}
                <div className="p-5">
                  {blog.project?.title && (
                    <p className="dash-eyebrow mb-1.5 !text-[10px]">
                      {blog.project.title}
                    </p>
                  )}

                  <h2 className="mb-2 line-clamp-2 min-h-10 text-[15px] font-semibold leading-snug text-[#26211b]">
                    {blog.title}
                  </h2>

                  <p className="mb-5 line-clamp-2 min-h-8 text-xs leading-relaxed text-[#8a8175]">
                    {excerpt(blog.content)}
                  </p>

                  <div className="flex items-center justify-between gap-3 border-t border-[#f0eadd] pt-3">
                    <span className="text-[11px] text-[#a89e8e]">
                      {formatDate(blog.created_at)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {blog.published && (
                        <a
                          href={`/blog/${blog.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[#a89e8e] transition hover:bg-[#f1ece2] hover:text-[#26211b]"
                          title="Voir l'article"
                        >
                          <ExternalLink size={15} />
                        </a>
                      )}

                      <Link
                        href={`/dayane/dashboard/blogs/${blog.id}`}
                        className="inline-flex min-h-8 items-center rounded-lg px-2.5 text-xs font-semibold text-[#277861] transition hover:bg-[#277861]/10"
                      >
                        Éditer{" "}
                        <span className="ml-1 transition-transform group-hover:translate-x-0.5">
                          →
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
