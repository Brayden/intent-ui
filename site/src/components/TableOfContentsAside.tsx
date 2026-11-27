import { TableOfContents, useTableOfContentsActiveId } from "@cloudflare/kumo";
import { useMemo } from "react";

export type TocSection = { id: string; title: string };

/** "On this page": the page's sections, with the one in view highlighted. Wide screens only. */
export function TableOfContentsAside({ sections }: { sections: TocSection[] }) {
  const ids = useMemo(() => sections.map((section) => section.id), [sections]);
  const { activeId, selectSection } = useTableOfContentsActiveId({ ids, offset: 96 });
  if (sections.length === 0) return null;
  return (
    <aside className="hidden w-56 shrink-0 border-l border-kumo-line xl:block">
      <div className="sticky top-14 max-h-[calc(100vh-3.5rem)] overflow-y-auto px-6 py-12">
        <TableOfContents>
          <TableOfContents.Title>On this page</TableOfContents.Title>
          <TableOfContents.List>
            {sections.map((section) => (
              <TableOfContents.Item
                key={section.id}
                href={`#${section.id}`}
                active={activeId === section.id}
                onClick={() => selectSection(section.id)}
                className="whitespace-normal"
              >
                {section.title}
              </TableOfContents.Item>
            ))}
          </TableOfContents.List>
        </TableOfContents>
      </div>
    </aside>
  );
}
