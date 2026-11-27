import { DOC_PAGES, type DocPage } from "./nav";

export type SearchResult = { doc: DocPage; snippet: string };

/** Markdown to searchable text: no code fences, markup or link targets. */
function plain(source: string): string {
  return source
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\\/g, "")
    .replace(/[#>*_`|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const INDEX = DOC_PAGES.map((doc) => ({ doc, text: plain(doc.source) }));

/** Pages whose title or text contains every word of the query, title matches first. */
export function searchDocs(query: string, limit = 8): SearchResult[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const results = INDEX.flatMap(({ doc, text }) => {
    const haystack = `${doc.title} ${text}`.toLowerCase();
    if (!words.every((word) => haystack.includes(word))) return [];
    const at = text.toLowerCase().indexOf(words[0]!); // words isn't empty
    const start = Math.max(0, at - 40);
    const snippet = at < 0 ? text.slice(0, 120) : `${start > 0 ? "…" : ""}${text.slice(start, at + 80)}…`;
    const titleHit = words.some((word) => doc.title.toLowerCase().includes(word));
    return [{ doc, snippet, rank: titleHit ? 0 : 1 }];
  });
  return results.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ doc, snippet }) => ({ doc, snippet }));
}
