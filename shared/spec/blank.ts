import type { z } from "zod";
import { contentPages, withShell } from "./shell";
import { CATALOG_VERSION, WorkspaceSchema, SPEC_VERSION, type Workspace } from "./workspace";

export const BLANK_PAGE_ID = "home";

/** A new, empty workspace: one page with a centered column and a single slot to build into. */
export function blankWorkspace(title: string): Workspace {
  const spec: z.input<typeof WorkspaceSchema> = {
    specVersion: SPEC_VERSION,
    catalogVersion: CATALOG_VERSION,
    pages: {
      [BLANK_PAGE_ID]: {
        id: BLANK_PAGE_ID,
        title,
        layout: {
          root: "page",
          nodes: {
            page: { kind: "html", tag: "div", className: "mx-auto flex max-w-6xl flex-col gap-6 p-6", children: ["main"] },
            main: { kind: "slot", className: "flex flex-col gap-6" },
          },
        },
      },
    },
    blocks: {},
    sources: {},
  };
  return WorkspaceSchema.parse(spec);
}

/**
 * A new, empty app (ADR 0024): a blank page inside an app shell whose layout is just the outlet,
 * so everything on screen, navigation and header included, is built and changed like the rest.
 */
export function blankApp(title: string): Workspace {
  return withShell(blankWorkspace(title));
}

/** A workspace's display title: its first (content) page's title. */
export function workspaceTitle(workspace: Workspace): string {
  return contentPages(workspace)[0]?.title ?? "Untitled";
}
