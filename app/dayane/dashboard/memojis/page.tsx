// app/dayane/dashboard/memojis/page.tsx
// AJOUTÉ : la page d'administration « Memoji » (protégée par le middleware comme les autres pages
// du dashboard : /dayane/dashboard/* exige une session).
import { getMemojis, getMemojiUsage } from "@/lib/actions/memojis";
import MemojiAdmin from "./memoji-admin";

// Page serveur : elle lit la bibliothèque et l'usage une seule fois, puis passe la main
// au composant client (recherche, onglets, renommage, import).
export default async function MemojisPage() {
  try {
    // Les deux lectures sont indépendantes : on les lance ensemble
    const [memojis, usage] = await Promise.all([getMemojis(), getMemojiUsage()]);
    return <MemojiAdmin memojis={memojis} usage={usage} />;
  } catch (error) {
    console.error(error); // trace côté serveur
    return (
      <p className="mx-auto max-w-6xl px-6 pt-32 text-sm text-red-600">
        Erreur de chargement de la bibliothèque de Memoji.
      </p>
    );
  }
}
