
export type ProjectCategories = {
  id: string
  name: string
}


export type Stacks = {
  id: string
  name: string
  icon: string | null   // peut être null si pas d'icône définie
  color: string | null  // peut être null si pas de couleur définie
}

export type Projects = {
  id: string
  category_id: string | null        // null si pas de catégorie assignée
  title: string
  description: string | null
  image_url: string | null          // null si pas d'image uploadée
  project_url: string | null        // null si pas de lien
  published: boolean                // remplace l'ancienne colonne status
  slug: string
  created_at: string
  updated_at: string
  category: ProjectCategories | null // null (et non undefined) quand la jointure ne trouve rien
  stacks: Stacks[]                   // toujours un tableau, vide si aucune stack
}

export type Blogs = {
  id: string
  project_id: string | null         // null si pas lié à un projet
  title: string
  slug: string
  excerpt: string | null            // résumé court affiché dans la liste (nullable : colonne ajoutée en SQL)
  content: string | null            // HTML généré par TipTap
  cover_url: string | null
  header_memoji: number | null      // AJOUTÉ : id du Memoji d'en-tête (1 à 999), null = aucun
  published: boolean
  created_at: string
  updated_at: string
  // Relation optionnelle
  project?: Projects                // le projet associé si demandé
}

export type Messages = {
  id: string
  name: string
  email: string
  category: 'Collaboration' | 'Freelance' | 'Question' | 'Autre'
  subject: string
  body: string
  read: boolean
  created_at: string
}

export type CreateProjectInput = {
  title: string
  description: string
  image_url: string | null
  project_url: string | null
  category_id: string | null
  published: boolean
}


// Ce qu'on envoie pour MODIFIER un projet (tous les champs sont optionnels)
export type UpdateProjectInput = Partial<CreateProjectInput>

// Même logique pour Blog
export type CreateBlogInput = Omit<Blogs, 'id' | 'created_at' | 'updated_at' | 'project'>
export type UpdateBlogInput = Partial<CreateBlogInput>