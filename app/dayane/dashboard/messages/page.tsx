import Dashcard from "@/components/dashcard";
import { getMessages, toggleMessageRead } from "@/lib/actions/messages";
import {
  Check,
  Mail,
  MailOpen,
  CheckCheck,
} from "lucide-react";

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function categoryStyle(category: string) {
  switch (category) {
    case "Collaboration":
      return "dash-badge-green";
    case "Freelance":
      return "dash-badge-amber";
    case "Question":
      return "dash-badge-neutral";
    default:
      return "dash-badge-neutral";
  }
}

export default async function MessagesPage() {
  const messages = await getMessages();
  const unreadCount = messages.filter((message) => !message.read).length;
  const readCount = messages.length - unreadCount;

  return (
    <main className="admin-padding min-h-screen pb-16">
      <div className="mx-auto w-full max-w-7xl">
        {/* En-tête */}
        <div className="mb-8 sm:mb-10">
          <p className="dash-eyebrow mb-2">Boîte de réception</p>
          <h1 className="dash-h1 text-4xl sm:text-5xl lg:text-6xl">Messages</h1>
          <p className="dash-sub mt-2 max-w-lg">
            Retrouvez les demandes reçues depuis votre portfolio.
          </p>
        </div>

        {/* Cartes de synthèse */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3 lg:mb-10">
          <Dashcard title="Tous les messages" count={messages.length} description="messages reçus" variant="default" icon={Mail} />
          <Dashcard title="Lus" count={readCount} description="messages consultés" variant="vert" icon={CheckCheck} />
          <Dashcard title="Non lus" count={unreadCount} description="à consulter" variant="orange" icon={MailOpen} />
        </div>

        {/* Tableau */}
        <section className="dash-card overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#ece5d8] px-6 py-4">
            <div>
              <h2 className="text-sm font-semibold text-[#26211b]">Tous les messages</h2>
              <p className="mt-1 text-xs text-[#8a8175]">
                {messages.length} message{messages.length > 1 ? "s" : ""} au total
              </p>
            </div>
            <Mail size={18} className="text-[#c8bda8]" />
          </div>

          {messages.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
              <div className="dash-icon-chip mb-4 size-14">
                <MailOpen size={25} />
              </div>
              <p className="font-semibold text-[#26211b]">Aucun message pour le moment</p>
              <p className="mt-1 text-sm text-[#8a8175]">
                Les messages envoyés depuis le portfolio apparaîtront ici.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#ece5d8] text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8a8175]">
                    <th scope="col" className="w-20 px-6 py-4">
                      Profil
                    </th>
                    <th scope="col" className="px-3 py-4">
                      Expéditeur
                    </th>
                    <th scope="col" className="w-44 px-3 py-4">
                      Catégorie
                    </th>
                    <th scope="col" className="px-3 py-4">
                      Sujet
                    </th>
                    <th scope="col" className="w-36 px-3 py-4">
                      Reçu
                    </th>
                    <th scope="col" className="w-40 px-3 py-4">
                      Statut
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f0eadd]">
                  {messages.map((message) => (
                    <tr
                      key={message.id}
                      className={`transition-colors hover:bg-[#277861]/[0.04] ${
                        !message.read ? "bg-[#277861]/[0.03]" : ""
                      }`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#2c8a70] to-[#163f35] text-xs font-bold text-white shadow-sm">
                          {getInitials(message.name)}
                        </div>
                      </td>
                      <td className="px-3 py-4">
                        <div className="max-w-[190px]">
                          <p className={`truncate text-sm ${!message.read ? "font-bold text-[#26211b]" : "font-semibold text-[#3d372e]"}`}>
                            {message.name}
                          </p>
                          <p className="mt-1 truncate text-xs text-[#8a8175]">
                            {message.email}
                          </p>
                        </div>
                      </td>
                      <td className="px-3 py-4">
                        <span className={`dash-badge ${categoryStyle(message.category)}`}>
                          {message.category}
                        </span>
                      </td>
                      <td className="max-w-[280px] px-3 py-4">
                        <p className={`truncate text-sm ${!message.read ? "font-semibold text-[#26211b]" : "text-[#5c5546]"}`}>
                          {message.subject}
                        </p>
                        <p className="mt-1 truncate text-xs text-[#8a8175]">
                          {message.body}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 text-xs text-[#8a8175]">
                        {formatDate(message.created_at)}
                      </td>
                      <td className="px-3 py-4">
                        <form
                          action={toggleMessageRead.bind(
                            null,
                            message.id,
                            !message.read,
                          )}
                        >
                          <button
                            type="submit"
                            className={`inline-flex min-h-9 items-center gap-2 rounded-lg px-2.5 text-xs font-semibold transition ${
                              message.read
                                ? "text-[#8a8175] hover:bg-[#f1ece2] hover:text-[#3d372e]"
                                : "text-[#277861] hover:bg-[#277861]/10"
                            }`}
                          >
                            {message.read ? (
                              <CheckCheck size={16} />
                            ) : (
                              <Check size={16} />
                            )}
                            {message.read ? "Lu" : "Non lu"}
                          </button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
