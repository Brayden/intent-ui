import type { LayoutTree } from "./nodes";
import type { RouteValues } from "./route";
import type { Block, Page, Workspace } from "./workspace";

/*
 * The app shell (ADR 0024): one page, named by `workspace.shell`, that frames every other page.
 * Its layout has one `outlet` node where the current page renders; its blocks (navigation, a
 * header, account info) show on every page. Pages people visit are the others ("content pages").
 */

/** Id the shell gets in a new app. */
export const SHELL_PAGE_ID = "shell";

/** An empty shell's layout: just the outlet, so the page looks the same until chrome is added. */
const EMPTY_SHELL_LAYOUT: LayoutTree = {
  root: "app",
  nodes: {
    app: { kind: "html", tag: "div", className: "flex min-h-screen flex-col", children: ["outlet"] },
    outlet: { kind: "outlet", className: "min-w-0 flex-1" },
  },
};

/**
 * The workspace with an empty app shell added (ADR 0024): a new app, or an existing document
 * becoming one (its navigation then moves into the shell). Unchanged if it already has a shell.
 */
export function withShell(workspace: Workspace): Workspace {
  if (workspace.shell) return workspace;
  let id = SHELL_PAGE_ID;
  for (let n = 2; workspace.pages[id]; n++) id = `${SHELL_PAGE_ID}-${n}`;
  const shell: Page = { id, title: "App shell", layout: EMPTY_SHELL_LAYOUT, params: {} };
  return { ...workspace, shell: id, pages: { ...workspace.pages, [id]: shell } };
}

/** The shell page, if the workspace has one. */
export const shellPage = (workspace: Workspace): Page | undefined => (workspace.shell ? workspace.pages[workspace.shell] : undefined);

/**
 * App-wide params (ADR 0025): the shell's params, accepted by every page and kept across
 * navigation, e.g. the account a switcher in the header picked. Read as `$route.<name>`.
 */
export const appParams = (workspace: Workspace): Page["params"] => shellPage(workspace)?.params ?? {};

/** A page as routing sees it: its own params plus the app-wide ones. The shell itself is unchanged. */
export function withAppParams<P extends Page | undefined>(workspace: Workspace, page: P): P {
  if (!page || isShell(workspace, page.id)) return page;
  const app = appParams(workspace);
  return Object.keys(app).length === 0 ? page : { ...page, params: { ...app, ...page.params } };
}

/** The app-wide values in a route, to carry them to the next page. */
export function appValues(workspace: Workspace, values: RouteValues): RouteValues {
  return Object.fromEntries(Object.keys(appParams(workspace)).flatMap((name) => (values[name] === undefined ? [] : [[name, values[name]]])));
}

/** True if `pageId` is the workspace's shell. */
export const isShell = (workspace: Workspace, pageId: string): boolean => workspace.shell !== undefined && workspace.shell === pageId;

/** The pages people visit: every page except the shell. */
export const contentPages = (workspace: Workspace): Page[] => Object.values(workspace.pages).filter((page) => !isShell(workspace, page.id));

/** The page an app opens on: its first content page. */
export const homePageId = (workspace: Workspace): string | undefined => contentPages(workspace)[0]?.id;

/**
 * Blocks shown when `pageId` is open: its own, plus the shell's (they frame every page). These are
 * the blocks whose data loads with the page.
 */
export function blocksShownOn(workspace: Workspace, pageId: string): Block[] {
  const shell = isShell(workspace, pageId) ? undefined : workspace.shell;
  return Object.values(workspace.blocks).filter((block) => block.page === pageId || (shell !== undefined && block.page === shell));
}

/** Outlet nodes reachable from a layout's root. */
export function outletIds(layout: LayoutTree): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const node = layout.nodes[id];
    if (node?.kind === "outlet") found.push(id);
    if (node?.kind === "html") for (const child of node.children ?? []) visit(child);
  };
  visit(layout.root);
  return found;
}

/**
 * Shell rules a schema can't express: the shell exists, its params (app-wide) are optional and
 * not redeclared by pages, and only it has an outlet (once).
 */
export function shellIssues(workspace: Workspace): string[] {
  const issues: string[] = [];
  if (workspace.shell !== undefined) {
    const shell = workspace.pages[workspace.shell];
    if (!shell) issues.push(`shell: unknown page "${workspace.shell}"`);
    else {
      for (const [name, param] of Object.entries(shell.params)) {
        if (!param.optional) issues.push(`shell param "${name}" must be optional: every page has to open without it`);
      }
      if (outletIds(shell.layout).length !== 1) issues.push(`shell page "${shell.id}" needs exactly one "outlet" layout node, where pages render`);
    }
    if (contentPages(workspace).length === 0) issues.push("an app with a shell needs at least one other page");
  }
  const app = appParams(workspace);
  for (const page of contentPages(workspace)) {
    if (outletIds(page.layout).length > 0) issues.push(`page "${page.id}": only the shell page's layout can have an "outlet"`);
    for (const name of Object.keys(page.params)) {
      if (name in app) issues.push(`page "${page.id}": param "${name}" is already app-wide (a shell param); remove it from the page`);
    }
  }
  return issues;
}
