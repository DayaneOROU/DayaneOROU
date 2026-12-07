// AJOUTÉ : tout le fichier. Coloration syntaxique des blocs de code, CÔTÉ PUBLIC UNIQUEMENT.
//
// Pourquoi pas de dépendance : la palette est figée (4 couleurs, voir --j-code-* dans journal.css)
// et seules quelques langues servent dans un journal. Un analyseur de ~2 Ko fait le travail, sans
// DOM, sans WebAssembly, sans grammaire à télécharger. La bibliothèque la plus légère du marché
// (sugar-high, Prism cœur + 1 grammaire) reste du même ordre de poids : on s'en passe donc.
//
// Contrat de sortie : chaque morceau coloré devient <span class="tok-com|tok-kw|tok-fn|tok-str">.
// Ces classes sont déjà stylées par journal.css : la couleur ne quitte jamais la feuille de style,
// et RIEN de coloré n'est stocké en base (on ne stocke que <pre><code class="language-…">).

// ---------------------------------------------------------------- outils HTML

// Les entités que TipTap peut écrire dans un bloc de code.
const ENTITIES: Record<string, string> = {
  "&lt;": "<",
  "&gt;": ">",
  "&amp;": "&",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": "\u00a0",
};

// « &lt;div&gt; » -> « <div> » : on travaille sur du texte pur, jamais sur des balises.
function unescapeHtml(value: string): string {
  return value.replace(/&(?:lt|gt|amp|quot|#39|apos|nbsp);/g, (entity) => ENTITIES[entity] ?? entity);
}

// « <div> » -> « &lt;div&gt; » : tout ce qui ressort de ce module est inerte.
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------------------------------------------------------------- langues connues

type Flavor = "code" | "html" | "css";

// Les mots-clés sont volontairement courts : ce sont les seuls mots mis en valeur.
const KEYWORDS: Record<string, string[]> = {
  javascript: ["const", "let", "var", "function", "return", "if", "else", "for", "while", "of", "in",
    "new", "class", "extends", "import", "from", "export", "default", "async", "await", "try", "catch",
    "finally", "throw", "typeof", "instanceof", "delete", "void", "yield", "switch", "case", "break",
    "continue", "do", "this", "super", "null", "undefined", "true", "false"],
  typescript: ["const", "let", "var", "function", "return", "if", "else", "for", "while", "of", "in",
    "new", "class", "extends", "implements", "interface", "type", "enum", "import", "from", "export",
    "default", "async", "await", "try", "catch", "finally", "throw", "typeof", "keyof", "as", "satisfies",
    "readonly", "public", "private", "protected", "static", "switch", "case", "break", "continue", "do",
    "this", "super", "null", "undefined", "true", "false", "never", "unknown", "any", "string", "number"],
  json: ["true", "false", "null"],
  python: ["def", "class", "return", "if", "elif", "else", "for", "while", "in", "not", "and", "or",
    "is", "None", "True", "False", "import", "from", "as", "with", "try", "except", "finally", "raise",
    "lambda", "yield", "global", "nonlocal", "pass", "break", "continue", "async", "await", "self"],
  bash: ["if", "then", "else", "elif", "fi", "for", "in", "do", "done", "while", "case", "esac",
    "function", "return", "export", "local", "cd", "echo", "npm", "npx", "git", "sudo", "mkdir", "rm"],
  sql: ["select", "from", "where", "insert", "into", "values", "update", "set", "delete", "create",
    "table", "alter", "drop", "join", "left", "right", "inner", "outer", "on", "group", "by", "order",
    "having", "limit", "offset", "as", "and", "or", "not", "null", "distinct", "union", "returning",
    "SELECT", "FROM", "WHERE", "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "TABLE",
    "JOIN", "LEFT", "RIGHT", "INNER", "ON", "GROUP", "BY", "ORDER", "LIMIT", "AS", "AND", "OR", "NOT", "NULL"],
};
KEYWORDS.tsx = KEYWORDS.typescript; // la syntaxe JSX n'ajoute pas de mot-clé

// Les noms écrits dans la base et leurs familles. `canon` désigne la liste de mots-clés à utiliser.
const LANGS: Record<string, { flavor: Flavor; line?: string; canon: string }> = {
  javascript: { flavor: "code", line: "//", canon: "javascript" },
  js: { flavor: "code", line: "//", canon: "javascript" },
  jsx: { flavor: "code", line: "//", canon: "javascript" },
  typescript: { flavor: "code", line: "//", canon: "typescript" },
  ts: { flavor: "code", line: "//", canon: "typescript" },
  tsx: { flavor: "code", line: "//", canon: "typescript" },
  json: { flavor: "code", canon: "json" },
  python: { flavor: "code", line: "#", canon: "python" },
  py: { flavor: "code", line: "#", canon: "python" },
  bash: { flavor: "code", line: "#", canon: "bash" },
  sh: { flavor: "code", line: "#", canon: "bash" },
  shell: { flavor: "code", line: "#", canon: "bash" },
  sql: { flavor: "code", line: "--", canon: "sql" },
  css: { flavor: "css", canon: "css" },
  scss: { flavor: "css", canon: "css" },
  html: { flavor: "html", canon: "html" },
  xml: { flavor: "html", canon: "html" },
  svg: { flavor: "html", canon: "html" },
};

// ---------------------------------------------------------------- jetons

type Kind = "" | "com" | "kw" | "fn" | "str";
type Token = { text: string; kind: Kind };

const WORD_START = /[A-Za-z_$@#-]/; // début d'un mot (le tiret sert aux propriétés CSS)
const WORD_PART = /[A-Za-z0-9_$@-]/;
const DIGIT = /[0-9]/;

// Lit une chaîne entre guillemets en respectant les échappements : renvoie la position de fin.
function endOfString(code: string, start: number): number {
  const quote = code[start];
  let i = start + 1;
  while (i < code.length) {
    if (code[i] === "\\") {
      i += 2; // le caractère suivant est échappé : on saute les deux
      continue;
    }
    if (code[i] === quote) return i + 1;
    i++;
  }
  return code.length; // guillemet non fermé : la chaîne va jusqu'au bout
}

// Découpe le code en jetons. `lang` est relu via LANGS (nom canonique pour les mots-clés).
function tokenizeCode(code: string, lang: string): Token[] {
  const info = LANGS[lang] ?? { flavor: "code" as Flavor, line: "//", canon: "javascript" };
  const keywords = new Set(KEYWORDS[info.canon] ?? []);
  const backtick = info.flavor === "code" && !["json", "sql", "python"].includes(info.canon);
  const tokens: Token[] = [];
  const push = (text: string, kind: Kind) => {
    if (!text) return;
    tokens.push({ text, kind });
  };

  let i = 0;
  while (i < code.length) {
    const c = code[i];
    const two = code.slice(i, i + 2);

    // Commentaires de bloc : /* … */ (et <!-- … --> pour HTML)
    if (two === "/*") {
      const end = code.indexOf("*/", i + 2);
      const stop = end === -1 ? code.length : end + 2;
      push(code.slice(i, stop), "com");
      i = stop;
      continue;
    }

    // Commentaire de ligne : // … , # … ou -- …
    if (info.line && code.startsWith(info.line, i)) {
      const end = code.indexOf("\n", i);
      const stop = end === -1 ? code.length : end;
      push(code.slice(i, stop), "com");
      i = stop;
      continue;
    }

    // Chaînes : " … ", ' … ', ` … ` (gabarits JS)
    if (c === '"' || c === "'" || (c === "`" && backtick)) {
      const stop = endOfString(code, i);
      push(code.slice(i, stop), "str");
      i = stop;
      continue;
    }

    // Nombres : laissés en couleur de texte (la palette ne prévoit pas de couleur de nombre)
    if (DIGIT.test(c)) {
      let j = i;
      while (j < code.length && /[0-9a-fA-FxX._]/.test(code[j])) j++;
      push(code.slice(i, j), "");
      i = j;
      continue;
    }

    // Mots : mot-clé, appel de fonction (suivi d'une parenthèse), sinon texte courant
    if (WORD_START.test(c)) {
      let j = i + 1;
      while (j < code.length && WORD_PART.test(code[j])) j++;
      const word = code.slice(i, j);
      const after = code.slice(j).match(/^\s*/)?.[0] ?? "";
      const next = code[j + after.length];
      if (keywords.has(word)) push(word, "kw");
      else if (next === "(" || next === "`") push(word, "fn"); // appel de fonction
      else push(word, "");
      i = j;
      continue;
    }

    // Tout le reste : un caractère de texte courant
    push(c, "");
    i++;
  }

  return tokens;
}

// CSS : les propriétés (mot suivi de « : ») sont mises en avant ; aucun appel de fonction
// ici, car un « var( » est une valeur. Les sélecteurs restent en couleur de texte.
function tokenizeCss(code: string): Token[] {
  const tokens = tokenizeCode(code, "css").map((token) =>
    token.kind === "fn" ? { text: token.text, kind: "" as Kind } : token
  );
  return tokens.map((token, index) => {
    if (token.kind !== "") return token; // commentaire ou chaîne : déjà classé
    const word = token.text.trimStart();
    if (!/^[a-z-]+$/.test(word) || word.length < 2) return token; // pas un nom de propriété
    // Premier texte non vide APRÈS ce mot : un « : » juste derrière signifie « propriété »
    let next = "";
    for (let k = index + 1; k < tokens.length; k++) {
      if (!tokens[k].text.trim()) continue;
      next = tokens[k].text.trimStart()[0];
      break;
    }
    return next === ":" ? { text: token.text, kind: "kw" as Kind } : token;
  });
}

// HTML / XML : balises en mots-clés, attributs en « fonctions », valeurs en chaînes.
function tokenizeHtml(code: string): Token[] {
  const tokens: Token[] = [];
  const push = (text: string, kind: Kind) => {
    if (text) tokens.push({ text, kind });
  };
  let i = 0;
  while (i < code.length) {
    if (code.startsWith("<!--", i)) {
      const end = code.indexOf("-->", i + 4);
      const stop = end === -1 ? code.length : end + 3;
      push(code.slice(i, stop), "com");
      i = stop;
      continue;
    }
    if (code[i] === "<") {
      // « <div » : le nom de la balise, jusqu'à l'espace ou la fin du chevron
      let j = i + 1;
      if (code[j] === "/") j++;
      const nameStart = j;
      while (j < code.length && /[A-Za-z0-9:_-]/.test(code[j])) j++;
      push(code.slice(i, nameStart), "");
      if (j > nameStart) push(code.slice(nameStart, j), "kw");
      i = j;
      // Les attributs, jusqu'au « > »
      while (i < code.length && code[i] !== ">") {
        if (code[i] === '"' || code[i] === "'") {
          const stop = endOfString(code, i);
          push(code.slice(i, stop), "str");
          i = stop;
          continue;
        }
        if (/[A-Za-z_:@-]/.test(code[i])) {
          let k = i + 1;
          while (k < code.length && /[A-Za-z0-9_:.@[\]-]/.test(code[k])) k++;
          push(code.slice(i, k), "fn"); // nom d'attribut
          i = k;
          continue;
        }
        push(code[i], "");
        i++;
      }
      continue;
    }
    if (code[i] === '"' || code[i] === "'") {
      const stop = endOfString(code, i);
      push(code.slice(i, stop), "str");
      i = stop;
      continue;
    }
    // texte entre les balises
    let j = i;
    while (j < code.length && code[j] !== "<" && code[j] !== '"' && code[j] !== "'") j++;
    push(code.slice(i, j), "");
    i = j;
  }
  return tokens;
}

// Colore un bloc : renvoie le HTML des jetons (déjà échappé).
function renderCode(code: string, lang: string): string {
  const info = LANGS[lang];
  if (!info) return escapeHtml(code); // langue inconnue : on n'invente rien

  const tokens =
    info.flavor === "html" ? tokenizeHtml(code) : info.flavor === "css" ? tokenizeCss(code) : tokenizeCode(code, lang);

  return tokens
    .map((token) => (token.kind ? `<span class="tok-${token.kind}">${escapeHtml(token.text)}</span>` : escapeHtml(token.text)))
    .join("");
}

// ---------------------------------------------------------------- application

// <pre><code class="language-…"> … </code></pre> (le contenu est non gourmand : un seul bloc à la fois)
const BLOCK_RE = /<pre\b[^>]*>\s*<code\b([^>]*)>([\s\S]*?)<\/code>\s*<\/pre>/gi;
const LANGUAGE_RE = /\blanguage-([a-z0-9+#-]+)/i;

/**
 * Remplace chaque bloc de code par le même bloc, coloré.
 * Le HTML d'entrée sort d'un nettoyage : ce module ne fait qu'ajouter des <span> à l'intérieur
 * de <pre><code>, et n'accepte comme langue qu'un petit jeu de caractères.
 */
export function highlightCodeBlocks(html: string): string {
  return html.replace(BLOCK_RE, (whole: string, attrs: string, inner: string) => {
    const language = LANGUAGE_RE.exec(attrs)?.[1]?.toLowerCase() ?? "";
    const info = LANGS[language];

    // Langue absente ou inconnue : le bloc reste tel quel (aucune couleur inventée)
    if (!info) return whole;

    const code = unescapeHtml(inner);
    return `<pre class="code-block"><code class="language-${language}">${renderCode(code, language)}</code></pre>`;
  });
}
