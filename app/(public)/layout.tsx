import type { Metadata } from "next";
import "@/app/globals.css";
import {
  Montserrat,
  Geist,
  Russo_One,
  Inter,
  Bebas_Neue,
  Kalam
} from "next/font/google";
// RETIRÉ : import ThemeWatcher (il n'était plus rendu dans le <body>). Mode sombre désactivé
// pour l'instant : voir components/theme-watcher.tsx (DARK_MODE_ENABLED) pour le réactiver.
// import ThemeWatcher from "@/components/theme-watcher";
import Navbar from "@/components/navbar";

const kalam = Kalam({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-kalam",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-montserrat",
  display: "swap",
});

const bebas = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-bebas",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-inter",
  display: "swap",
});

const russoOne = Russo_One({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-russo",
  display: "swap",
});

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });



export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ⚠️ CORRIGÉ : ce layout rendait à son tour <html> et <body>, alors que le layout RACINE
  // (app/layout.tsx) les fournit déjà. Résultat : deux <html>/<body> imbriqués dans la page
  // servie — du HTML invalide. Le navigateur le répare à l'analyse (il fusionne les attributs),
  // donc le DOM côté client ne correspond plus au HTML côté serveur : c'est exactement
  // l'erreur « A tree hydrated but some attributes … didn't match ».
  // Un layout imbriqué doit rendre un fragment : ici un simple <div> qui porte les mêmes
  // classes (polices + hauteur d'écran), sur lequel tout le sous-arbre public hérite.
  return (
    <div
      className={`${russoOne.variable} ${montserrat.variable} ${geist.variable} ${inter.variable} ${bebas.variable} ${kalam.variable} min-h-screen antialiased`}
    >
      <Navbar />
      {children}
    </div>
  );
}