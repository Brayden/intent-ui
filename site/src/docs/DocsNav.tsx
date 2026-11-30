import { Input } from "@cloudflare/kumo";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { onInternalClick } from "../router";
import { DOC_SECTIONS, docHref, type DocPage } from "./nav";
import { searchDocs } from "./search";

/** The docs' navigation: a search box, then every section's pages (or the search results). */
export function DocsNav({ current, onNavigate }: { current: DocPage; onNavigate?: () => void }) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchDocs(query), [query]);
  const go = (event: React.MouseEvent<HTMLAnchorElement>) => {
    onInternalClick(event);
    setQuery("");
    onNavigate?.();
  };

  return (
    <nav aria-label="Documentation" className="flex flex-col gap-6">
      <div className="relative">
        <MagnifyingGlass size={16} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-kumo-subtle" aria-hidden />
        <Input aria-label="Search the docs" placeholder="Search the docs" value={query} onChange={(event) => setQuery(event.target.value)} className="w-full pl-8" />
      </div>
      {query.trim() ? (
        <SearchResults results={results} onClick={go} />
      ) : (
        DOC_SECTIONS.map((section) => (
          <div key={section.title} className="flex flex-col gap-1">
            <p className="mb-1 px-2 text-xs font-medium tracking-wide text-kumo-subtle uppercase">{section.title}</p>
            {section.pages.map((doc) => (
              <a
                key={doc.slug}
                href={docHref(doc)}
                onClick={go}
                aria-current={doc === current ? "page" : undefined}
                className={`rounded-md px-2 py-1.5 text-sm no-underline ${doc === current ? "bg-kumo-tint font-medium text-kumo-strong" : "text-kumo-subtle hover:text-kumo-default"}`}
              >
                {doc.title}
              </a>
            ))}
          </div>
        ))
      )}
    </nav>
  );
}

function SearchResults({ results, onClick }: { results: ReturnType<typeof searchDocs>; onClick: (event: React.MouseEvent<HTMLAnchorElement>) => void }) {
  if (results.length === 0) return <p className="px-2 text-sm text-kumo-subtle">No pages match.</p>;
  return (
    <ul className="flex flex-col gap-1" aria-label="Search results">
      {results.map(({ doc, snippet }) => (
        <li key={doc.slug}>
          <a href={docHref(doc)} onClick={onClick} className="block rounded-md px-2 py-2 no-underline hover:bg-kumo-tint">
            <span className="block text-sm font-medium text-kumo-strong">{doc.title}</span>
            <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-kumo-subtle">{snippet}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
