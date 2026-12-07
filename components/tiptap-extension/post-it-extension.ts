// AJOUTÉ : tout le fichier. Le nœud « Post-it » : un carré jaune collé, dans lequel ON PEUT TAPER.
import { Node, mergeAttributes } from "@tiptap/core"; // classe de base pour fabriquer un nœud personnalisé

export const PostIt = Node.create({
  name: "postIt", // identifiant interne (utilisé par le menu)
  group: "block", // un bloc, comme un paragraphe
  content: "text*", // un seul paragraphe de texte éditable (gras / italique autorisés)
  defining: true, // le bloc garde son type quand on colle du texte dedans

  // Aucune information à mémoriser : tout le style vient du CSS (fond, rotation, scotch)
  parseHTML() {
    return [{ tag: "div.post-it" }]; // le contrat de journal.css : <div class="post-it">
  },

  // ÉCRITURE : le HTML produit. Le « 0 » est le trou où TipTap place le texte saisi.
  // MODIFIÉ : HTMLAttributes fusionné à la main pour que les attributs globaux de la grille
  // (data-span / data-pos) soient bien écrits dans le HTML enregistré.
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes({ class: "post-it" }, HTMLAttributes), 0];
  },

  // AJOUTÉ : Entrée dans un post-it = on en sort vers un nouveau paragraphe juste dessous
  // (sans ça, Entrée couperait le post-it en deux)
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => {
        const { $from } = editor.state.selection; // position du curseur
        if ($from.parent.type.name !== this.name) return false; // pas dans un post-it : comportement normal
        const after = $from.after(); // position juste après le bloc post-it
        return editor
          .chain()
          .insertContentAt(after, { type: "paragraph" }) // crée le paragraphe sous le post-it
          .focus(after + 1) // place le curseur dedans
          .run();
      },
    };
  },
});
