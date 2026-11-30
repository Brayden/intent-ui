import { Collapsible } from "@cloudflare/kumo";
import { Toasty } from "@cloudflare/kumo/components/toast";
import { ArrowLeft, ArrowRight, PencilSimple } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";
import { TableOfContentsAside, type TocSection } from "../components/TableOfContentsAside";
import { REPO_BRANCH, REPO_URL } from "../config";
import { Markdown } from "../markdown/Markdown";
import { parseMarkdown, plainText, type Block } from "../markdown/parse";
import { onInternalClick } from "../router";
import { DOCS_EMBEDS } from "./embeds";
import { DocsNav } from "./DocsNav";
import { DOC_PAGES, docHref, type DocPage } from "./nav";

const CONTENT_PATH = "site/src/docs/content";

/** Scrolls to the URL's #anchor once the page's headings exist (after navigation or on load). */
function useScrollToHash(key: string): void {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [key]);
}

/** One docs page: navigation on the left, the page, and "On this page" on wide screens. */
export function DocsPage({ doc }: { doc: DocPage }) {
  const blocks = useMemo(() => parseMarkdown(doc.source), [doc]);
  const sections = useMemo(
    () => blocks.flatMap((block: Block): TocSection[] => (block.type === "heading" && block.level === 2 ? [{ id: block.id, title: plainText(block.children) }] : [])),
    [blocks],
  );
  const [menuOpen, setMenuOpen] = useState(false);
  useScrollToHash(doc.slug);
  useEffect(() => {
    document.title = `${doc.title} · Intent UI docs`;
  }, [doc]);

  return (
    <Toasty>
      <main className="flex">
        <aside className="hidden w-60 shrink-0 border-r border-kumo-line lg:block">
          <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto px-4 py-10">
            <DocsNav current={doc} />
          </div>
        </aside>
        <article className="min-w-0 flex-1 px-4 pt-6 pb-24 sm:px-8 lg:px-12 lg:pt-12">
          <div className="mb-6 rounded-md border border-kumo-line lg:hidden">
            <Collapsible.Root open={menuOpen} onOpenChange={setMenuOpen}>
              <Collapsible.DefaultTrigger className="w-full px-3 py-2">Docs menu · {doc.title}</Collapsible.DefaultTrigger>
              <Collapsible.DefaultPanel>
                <div className="px-3 pb-4">
                  <DocsNav current={doc} onNavigate={() => setMenuOpen(false)} />
                </div>
              </Collapsible.DefaultPanel>
            </Collapsible.Root>
          </div>
          <div className="mx-auto max-w-3xl">
            <Markdown blocks={blocks} embeds={DOCS_EMBEDS} />
            <PageFooter doc={doc} />
          </div>
        </article>
        <TableOfContentsAside sections={sections} />
      </main>
    </Toasty>
  );
}

/** Previous and next pages, and where to edit this one. */
function PageFooter({ doc }: { doc: DocPage }) {
  const index = DOC_PAGES.indexOf(doc);
  const previous = DOC_PAGES[index - 1];
  const next = DOC_PAGES[index + 1];
  return (
    <footer className="mt-16 flex flex-col gap-6 border-t border-kumo-hairline pt-8">
      <div className="grid gap-3 sm:grid-cols-2">
        {previous ? <PagerLink doc={previous} direction="previous" /> : <span />}
        {next && <PagerLink doc={next} direction="next" />}
      </div>
      <a
        href={`${REPO_URL}/blob/${REPO_BRANCH}/${CONTENT_PATH}/${doc.file}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 self-start text-sm text-kumo-subtle no-underline hover:text-kumo-default"
      >
        <PencilSimple size={14} aria-hidden /> Edit this page on GitHub
      </a>
    </footer>
  );
}

function PagerLink({ doc, direction }: { doc: DocPage; direction: "previous" | "next" }) {
  const next = direction === "next";
  return (
    <a
      href={docHref(doc)}
      onClick={onInternalClick}
      className={`flex flex-col gap-1 rounded-lg border border-kumo-line p-4 no-underline hover:border-kumo-brand ${next ? "sm:col-start-2 sm:items-end sm:text-right" : ""}`}
    >
      <span className="inline-flex items-center gap-1 text-xs text-kumo-subtle">
        {!next && <ArrowLeft size={12} aria-hidden />}
        {next ? "Next" : "Previous"}
        {next && <ArrowRight size={12} aria-hidden />}
      </span>
      <span className="font-medium text-kumo-strong">{doc.title}</span>
    </a>
  );
}
