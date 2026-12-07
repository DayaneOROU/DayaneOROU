// AJOUTÉ : tout le fichier. Le nœud « Vidéo YouTube » : une vignette sombre avec sa légende.
// IMPORTANT : on n'enregistre JAMAIS d'iframe en base. Le bloc enregistré est
// <figure class="video-embed" data-youtube-id="…"><figcaption>…</figcaption></figure>
// et c'est le rendu public (lib/journal-html.ts) qui fabrique l'iframe du lecteur.
import { Node, mergeAttributes } from "@tiptap/core"; // classe de base + fusion des attributs HTML
import { extractYouTubeId } from "@/lib/youtube"; // extraction + validation de l'identifiant

export const VideoEmbed = Node.create({
  name: "videoEmbed", // identifiant interne (utilisé par le menu)
  group: "block", // un bloc, comme un paragraphe
  content: "text*", // le texte est la LÉGENDE : elle reste modifiable dans l'éditeur
  defining: true, // le bloc garde son type quand on colle du texte dedans

  // La seule information mémorisée : l'identifiant de la vidéo (data-youtube-id)
  addAttributes() {
    return {
      youtubeId: {
        default: null,
        // LECTURE : on revalide ce qui est en base, et on accepte aussi une URL égarée dans l'attribut
        parseHTML: (element: HTMLElement) => extractYouTubeId(element.getAttribute("data-youtube-id")),
        // ÉCRITURE : l'attribut n'est écrit que s'il y a un identifiant valide
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes.youtubeId ? { "data-youtube-id": attributes.youtubeId } : {},
      },
    };
  },

  // LECTURE : retrouver le bloc dans du HTML déjà enregistré.
  // contentElement : le texte relu est celui de la <figcaption>, pas de la balise <figure>.
  parseHTML() {
    return [{ tag: "figure.video-embed", contentElement: "figcaption" }];
  },

  // ÉCRITURE : exactement la forme enregistrée en base. Le « 0 » est le trou où TipTap place la légende.
  // La <figcaption> est toujours écrite (même vide) pour que lecture et écriture restent symétriques.
  renderHTML({ HTMLAttributes }) {
    return ["figure", mergeAttributes({ class: "video-embed" }, HTMLAttributes), ["figcaption", {}, 0]];
  },

  // AJOUTÉ : Entrée dans la légende = on sort vers un paragraphe juste dessous
  // (sans ça, Entrée couperait le bloc vidéo en deux)
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { $from } = editor.state.selection; // position du curseur
        if ($from.parent.type.name !== this.name) return false; // pas dans la légende : comportement normal
        const after = $from.after(); // position juste après le bloc vidéo
        return editor
          .chain()
          .insertContentAt(after, { type: "paragraph" }) // crée le paragraphe sous le bloc
          .focus(after + 1) // place le curseur dedans
          .run();
      },
    };
  },
});
