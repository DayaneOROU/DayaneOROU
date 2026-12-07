import type { NextConfig } from "next";

// AJOUTÉ : politique de sécurité du contenu (CSP), réduite au strict nécessaire.
// Seule la directive `frame-src` est déclarée : elle autorise les cadres de la vidéo
// YouTube « sans cookie » (youtube-nocookie.com) et ceux du site lui-même.
// Comme `default-src` n'est PAS déclarée, aucune autre ressource (scripts, styles,
// images, polices, requêtes) n'est restreinte : rien du site existant ne change.
const CONTENT_SECURITY_POLICY = [
  "frame-src 'self' https://www.youtube-nocookie.com https://www.youtube.com",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY }],
      },
    ];
  },
};

export default nextConfig;
