// AJOUTÉ : tout le fichier. La marque « Badge techno » : une pastille posée SUR le texte sélectionné.
// (Une « marque » et non un bloc : elle décore du texte existant, comme le gras ou le surlignage.)
import { Mark, mergeAttributes } from "@tiptap/core"; // Mark = classe de base des marques

export const TechBadge = Mark.create({
  name: "techBadge", // identifiant interne (utilisé par le menu)
  inclusive: false, // le texte tapé APRÈS la pastille n'est pas automatiquement badgé
  keepOnSplit: false, // couper le texte au milieu d'une pastille ne la prolonge pas

  // LECTURE : retrouver la pastille dans du HTML déjà enregistré
  parseHTML() {
    return [{ tag: "span.tech-badge" }]; // le contrat de journal.css : <span class="tech-badge">
  },

  // ÉCRITURE : le HTML produit. Le « 0 » est le trou où TipTap place le texte badgé.
  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes({ class: "tech-badge" }, HTMLAttributes), 0];
  },
});
