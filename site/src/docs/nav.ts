import apiBuildPlugin from "./content/api-build-plugin.md?raw";
import apiReact from "./content/api-react.md?raw";
import apiServer from "./content/api-server.md?raw";
import changelog from "./content/changelog.md?raw";
import components from "./content/components.md?raw";
import brand from "./content/brand.md?raw";
import concepts from "./content/concepts.md?raw";
import customizingPages from "./content/customizing-pages.md?raw";
import designRules from "./content/design-rules.md?raw";
import dataAndTools from "./content/data-and-tools.md?raw";
import frameworks from "./content/frameworks.md?raw";
import generatedPages from "./content/generated-pages.md?raw";
import introduction from "./content/introduction.md?raw";
import quickStart from "./content/quick-start.md?raw";
import security from "./content/security.md?raw";
import selfHosting from "./content/self-hosting.md?raw";
import serverAndClient from "./content/server-and-client.md?raw";
import server from "./content/server.md?raw";
import yourComponents from "./content/your-components.md?raw";
import yourSitesTools from "./content/your-sites-tools.md?raw";

/*
 * The docs' structure: sections and pages in reading order. Each page is a Markdown file in
 * ./content; its slug is its URL under /docs (the first page is /docs itself).
 */

export type DocPage = { slug: string; title: string; file: string; source: string };
export type DocSection = { title: string; pages: DocPage[] };

const page = (slug: string, title: string, source: string): DocPage => ({ slug, title, file: `${slug}.md`, source });

export const DOC_SECTIONS: DocSection[] = [
  {
    title: "Getting started",
    pages: [
      page("introduction", "Introduction", introduction),
      page("quick-start", "Quick start", quickStart),
      page("self-hosting", "Self-hosting", selfHosting),
      page("server-and-client", "Server and client", serverAndClient),
      page("concepts", "How it works", concepts),
    ],
  },
  {
    title: "Guides",
    pages: [
      page("customizing-pages", "Customizing your pages", customizingPages),
      page("generated-pages", "Generated pages", generatedPages),
      page("your-components", "Your components", yourComponents),
      page("design-rules", "Design rules (DESIGN.md)", designRules),
      page("brand", "Your brand", brand),
      page("data-and-tools", "Data and tools", dataAndTools),
      page("your-sites-tools", "Your site's tools (WebMCP)", yourSitesTools),
      page("server", "Running the server", server),
      page("frameworks", "Frameworks and routers", frameworks),
      page("security", "Security and privacy", security),
    ],
  },
  {
    title: "Reference",
    pages: [
      page("api-react", "@intent-ui/react", apiReact),
      page("api-server", "@intent-ui/server", apiServer),
      page("api-build-plugin", "@intent-ui/build-plugin", apiBuildPlugin),
      page("components", "Component catalog", components),
      page("changelog", "Changelog", changelog),
    ],
  },
];

export const DOC_PAGES: DocPage[] = DOC_SECTIONS.flatMap((section) => section.pages);

/** The URL of a page: /docs for the first, /docs/<slug> for the rest. */
export const docHref = (doc: DocPage) => (doc === DOC_PAGES[0] ? "/docs" : `/docs/${doc.slug}`);

/** The page at a pathname under /docs, or null. */
export function findDoc(pathname: string): DocPage | null {
  const slug = pathname.replace(/^\/docs\/?/, "").replace(/\/+$/, "");
  return slug === "" ? DOC_PAGES[0]! : (DOC_PAGES.find((doc) => doc.slug === slug) ?? null); // DOC_PAGES isn't empty
}
