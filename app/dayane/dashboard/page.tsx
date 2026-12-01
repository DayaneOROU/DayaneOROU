import Link from "next/link";
import {
  FolderOpenDot,
  FilePen,
  MessageSquare,
  MailOpen,
  ArrowRight,
  Plus,
  Layers,
} from "lucide-react";
import Dashcard from "@/components/dashcard";
import { getProjects } from "@/lib/actions/projects";
import { getBlogs } from "@/lib/actions/blogs";
import { getMessages } from "@/lib/actions/messages";

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
  });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Bonjour";
  if (h < 18) return "Bon après-midi";
  return "Bonsoir";
}

export default async function DashboardPage() {
  // Chargement en parallèle des trois sources
  const [projectsResult, blogs, messages] = await Promise.all([
    getProjects(),
    getBlogs().catch(() => []),
    getMessages().catch(() => []),
  ]);

  const projects = (projectsResult.data as { id: string; title: string }[]) ?? [];
  const unread = messages.filter((m) => !m.read);
  const publishedBlogs = blogs.filter((b) => b.published);

  const stats = [
    { title: "Projets", count: projects.length, description: "au portfolio", variant: "vert" as const, icon: FolderOpenDot, href: "/dayane/dashboard/projects" },
    { title: "Articles", count: blogs.length, description: `${publishedBlogs.length} publiés`, variant: "default" as const, icon: FilePen, href: "/dayane/dashboard/blogs" },
    { title: "Messages", count: messages.length, description: `${unread.length} non lus`, variant: unread.length > 0 ? ("orange" as const) : ("default" as const), icon: MessageSquare, href: "/dayane/dashboard/messages" },
  ];

  return (
    <div className="admin-padding min-h-screen pb-16">
      <div className="mx-auto w-full max-w-7xl">
        {/* ── Salutation ── */}
        <header className="mb-10">
          <p className="dash-eyebrow mb-2">
            {new Date().toLocaleDateString("fr-FR", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
          <h1 className="dash-h1 text-4xl sm:text-5xl">
            {greeting()}, Dayane
          </h1>
          <p className="dash-sub mt-2 max-w-lg">
            {unread.length > 0
              ? `Vous avez ${unread.length} message${unread.length > 1 ? "s" : ""} en attente de réponse.`
              : "Tout est à jour, aucun message en attente."}
          </p>
        </header>

        {/* ── Statistiques ── */}
        <div className="mb-10 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {stats.map((s) => (
            <Link key={s.title} href={s.href} className="block">
              <Dashcard
                title={s.title}
                count={s.count}
                description={s.description}
                variant={s.variant}
                icon={s.icon}
              />
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* ── Messages récents ── */}
          <section className="dash-card lg:col-span-3">
            <div className="flex items-center justify-between border-b border-[#ece5d8] px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="dash-icon-chip size-9">
                  <MailOpen size={16} />
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#26211b]">Messages récents</h2>
                  <p className="text-xs text-[#8a8175]">les 5 derniers reçus</p>
                </div>
              </div>
              <Link
                href="/dayane/dashboard/messages"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#277861] transition hover:gap-2"
              >
                Tout voir <ArrowRight size={13} />
              </Link>
            </div>

            {messages.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-[#8a8175]">
                Aucun message pour le moment.
              </p>
            ) : (
              <ul className="divide-y divide-[#f0eadd]">
                {messages.slice(0, 5).map((m) => (
                  <li key={m.id} className="flex items-center gap-4 px-6 py-3.5">
                    <span
                      className={`size-2 shrink-0 rounded-full ${
                        m.read ? "bg-[#d9d0c0]" : "bg-[#277861]"
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm ${m.read ? "text-[#5c5546]" : "font-semibold text-[#26211b]"}`}>
                        {m.name}
                      </p>
                      <p className="truncate text-xs text-[#8a8175]">{m.subject}</p>
                    </div>
                    <span className="shrink-0 text-xs text-[#a89e8e]">
                      {formatDate(m.created_at)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ── Colonne latérale : actions + derniers articles ── */}
          <div className="flex flex-col gap-6 lg:col-span-2">
            <section className="dash-card p-6">
              <h2 className="text-sm font-semibold text-[#26211b]">Actions rapides</h2>
              <div className="mt-4 flex flex-col gap-2.5">
                <Link href="/dayane/dashboard/blogs/add" className="dash-btn-primary w-full">
                  <Plus size={16} /> Écrire un article
                </Link>
                <Link href="/dayane/dashboard/projects" className="dash-btn-ghost w-full">
                  <FolderOpenDot size={16} /> Gérer les projets
                </Link>
                <Link href="/dayane/dashboard/stacks" className="dash-btn-ghost w-full">
                  <Layers size={16} /> Gérer les stacks
                </Link>
              </div>
            </section>

            <section className="dash-card">
              <div className="flex items-center justify-between border-b border-[#ece5d8] px-6 py-4">
                <h2 className="text-sm font-semibold text-[#26211b]">Derniers articles</h2>
                <Link
                  href="/dayane/dashboard/blogs"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#277861] transition hover:gap-2"
                >
                  Tout voir <ArrowRight size={13} />
                </Link>
              </div>
              {blogs.length === 0 ? (
                <p className="px-6 py-8 text-center text-sm text-[#8a8175]">
                  Aucun article pour le moment.
                </p>
              ) : (
                <ul className="divide-y divide-[#f0eadd]">
                  {blogs.slice(0, 4).map((b) => (
                    <li key={b.id} className="flex items-center justify-between gap-3 px-6 py-3">
                      <Link
                        href={`/dayane/dashboard/blogs/${b.id}`}
                        className="min-w-0 flex-1 truncate text-sm text-[#3d372e] transition hover:text-[#277861]"
                      >
                        {b.title}
                      </Link>
                      <span
                        className={`dash-badge shrink-0 ${
                          b.published ? "dash-badge-green" : "dash-badge-neutral"
                        }`}
                      >
                        {b.published ? "Publié" : "Brouillon"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
