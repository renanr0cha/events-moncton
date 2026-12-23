const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  laquo: "«",
  raquo: "»",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  agrave: "à",
  acirc: "â",
  ccedil: "ç",
  ocirc: "ô",
  icirc: "î",
  ucirc: "û",
  Eacute: "É",
  Agrave: "À",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1]?.toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
    }
    return NAMED[code] ?? whole;
  });
}

/** Tags out, entities decoded, whitespace collapsed. Never used to produce HTML. */
export function plain(html: string): string {
  const text = html.replace(/<br\s*\/?>|<\/(p|div|li|h\d)>/gi, "\n").replace(/<[^>]*>/g, " ");
  return decodeEntities(decodeEntities(text))
    .replace(/[\u200b\ufeff]/g, "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();
}

export const oneLine = (html: string) => plain(html).replace(/\s*\n\s*/g, " ");

export const stripAccents = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function slug(text: string, max = 70): string {
  const s = stripAccents(text)
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s.length <= max ? s : s.slice(0, max).replace(/-[^-]*$/, "");
}

/** Small stable hash for ids. Not for security. */
export function hash(text: string): string {
  let h = 0x811c9dc5;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36).padStart(7, "0").slice(-6);
}

const STOP = new Set(
  "a an and at by for from in is of on the to with presents presented presente presentent le la les l un une des de du d et au aux avec en dans pour par sur moncton dieppe riverview".split(" "),
);

/** The words that identify a title, for comparing the same event across sources. */
export function titleWords(title: string): Set<string> {
  const words = stripAccents(title).toLowerCase().replace(/['’]s\b/g, "").match(/[a-z0-9]+/g) ?? [];
  const kept = words.filter((w) => !STOP.has(w));
  return new Set(kept.length ? kept : words);
}

/** 1 when one title is contained in the other, otherwise the share of words in common. */
export function titleSimilarity(a: string, b: string): number {
  const x = titleWords(a);
  const y = titleWords(b);
  if (!x.size || !y.size) return 0;
  let common = 0;
  for (const w of x) if (y.has(w)) common++;
  const smaller = Math.min(x.size, y.size);
  if (common === smaller && smaller >= 2) return 1;
  return common / (x.size + y.size - common);
}

