import { describe, expect, it } from "bun:test";
import {
  appParams,
  appValues,
  applyComposeChanges,
  applyPageChanges,
  blankApp,
  blankWorkspace,
  blocksShownOn,
  ComposeChangesSchema,
  contentPages,
  documentIssues,
  homePageId,
  pickRoute,
  routeDependentBlocks,
  routeWriteIssues,
  shellIssues,
  withAppParams,
  type Workspace,
} from "../../shared/spec";
import { leadsTo } from "../../src/features/renderer/lib/currentPage";

/* The app shell (ADR 0024): one page framing the others, with an outlet where they render. */

const navBlock = {
  id: "nav",
  slot: "nav",
  order: 0,
  inputs: {},
  view: { expr: "{}" },
  root: "links",
  nodes: { links: { type: "Link", props: { text: "Home" }, action: { name: "navigate", params: { page: "home" } } } },
};

/** The shell gets a nav slot beside the outlet and a nav block; the page gets nothing. */
const withNav = ComposeChangesSchema.parse({
  shell: {
    layoutOps: [
      { op: "upsert", id: "app", node: { kind: "html", tag: "div", className: "grid min-h-screen", children: ["nav", "outlet"] } },
      { op: "upsert", id: "nav", node: { kind: "slot" } },
    ],
    newBlocks: [navBlock],
  },
});

describe("blank app", () => {
  it("is a valid document whose home is the content page, not the shell", () => {
    const app = blankApp("Home");
    expect(documentIssues(app)).toEqual([]);
    expect(homePageId(app)).toBe("home");
    expect(contentPages(app).map((page) => page.id)).toEqual(["home"]);
  });
});

describe("compose changes with a shell part", () => {
  it("apply to the shell, and its blocks load with every page", () => {
    const { workspace, issues } = applyComposeChanges(blankApp("Home"), "home", withNav);
    expect(issues).toEqual([]);
    expect(workspace.blocks.nav?.page).toBe("shell");
    expect(documentIssues(workspace)).toEqual([]);
    expect(blocksShownOn(workspace, "home").map((block) => block.id)).toEqual(["nav"]);
    expect(blocksShownOn(workspace, "shell").map((block) => block.id)).toEqual(["nav"]);
  });

  it("create the shell in a document without one", () => {
    const { workspace, issues } = applyComposeChanges(blankWorkspace("Home"), "home", withNav);
    expect(issues).toEqual([]);
    expect(workspace.shell).toBe("shell");
    expect(workspace.blocks.nav?.page).toBe("shell");
    expect(documentIssues(workspace)).toEqual([]);
  });

  it("move per-page navigation into the shell, removing every page's copy", () => {
    // Two pages, each with its own copy of the nav in a "side" slot next to "main".
    const page = (id: string) => ({
      id,
      title: id,
      params: {},
      layout: {
        root: "page",
        nodes: {
          page: { kind: "html" as const, tag: "div" as const, children: ["side", "main"] },
          side: { kind: "slot" as const },
          main: { kind: "slot" as const },
        },
      },
    });
    const copy = (id: string, pageId: string) => ({ ...ComposeChangesSchema.parse({ newBlocks: [navBlock] }).newBlocks[0]!, id, page: pageId, slot: "side", ui: {} });
    const base = blankWorkspace("Home");
    const before: Workspace = {
      ...base,
      pages: { home: page("home"), workers: page("workers") },
      blocks: { "nav-home": copy("nav-home", "home"), "nav-workers": copy("nav-workers", "workers") },
    };
    const removeSide = { layoutOps: [{ op: "upsert", id: "page", node: { kind: "html", tag: "div", children: ["main"] } }, { op: "remove", id: "side" }], removeBlocks: [] as string[] };
    const { workspace, issues } = applyComposeChanges(
      before,
      "home",
      ComposeChangesSchema.parse({
        ...withNav,
        ...removeSide,
        removeBlocks: ["nav-home"],
        otherPages: [{ pageId: "workers", ...removeSide, removeBlocks: ["nav-workers"] }],
      }),
    );
    expect(issues).toEqual([]);
    expect(Object.values(workspace.blocks).map((block) => `${block.page}/${block.id}`)).toEqual(["shell/nav"]);
    expect(Object.keys(workspace.pages.workers!.layout.nodes)).toEqual(["page", "main"]);
    expect(documentIssues(workspace)).toEqual([]);
  });

  it("can't use otherPages for the current page or the shell", () => {
    const { issues } = applyComposeChanges(blankApp("Home"), "home", ComposeChangesSchema.parse({ otherPages: [{ pageId: "shell" }, { pageId: "home" }] }));
    expect(issues.filter((issue) => issue.startsWith("otherPages"))).toHaveLength(2);
  });

  it("can't reuse a block id from another page", () => {
    const first = applyComposeChanges(blankApp("Home"), "home", withNav).workspace;
    const again = applyComposeChanges(first, "home", ComposeChangesSchema.parse({ newBlocks: [{ ...navBlock, slot: "main" }] }));
    expect(again.issues).toContain(`new block id "nav" is already used on page "shell"`);
  });
});

describe("outlets", () => {
  it("can be moved but not removed from the shell, nor added to a page", () => {
    const app = blankApp("Home");
    const shell = app.pages.shell!.layout;
    const removed = applyPageChanges(shell, [], ComposeChangesSchema.parse({ layoutOps: [{ op: "remove", id: "outlet" }] }));
    expect(removed.issues.some((issue) => issue.includes("keep the \"outlet\""))).toBe(true);
    const moved = applyPageChanges(shell, [], ComposeChangesSchema.parse({
      layoutOps: [
        { op: "upsert", id: "app", node: { kind: "html", tag: "div", children: ["main"] } },
        { op: "upsert", id: "main", node: { kind: "html", tag: "main", children: ["outlet"] } },
      ],
    }));
    expect(moved.issues).toEqual([]);
    const page = app.pages.home!.layout;
    const added = applyPageChanges(page, [], ComposeChangesSchema.parse({
      layoutOps: [{ op: "upsert", id: "page", node: { kind: "html", tag: "div", children: ["main", "x"] } }, { op: "upsert", id: "x", node: { kind: "outlet" } }],
    }));
    expect(added.issues.some((issue) => issue.includes("only the app shell"))).toBe(true);
  });

  it("are checked across the document", () => {
    const app = blankApp("Home");
    const noOutlet: Workspace = { ...app, pages: { ...app.pages, shell: { ...app.pages.shell!, layout: { root: "app", nodes: { app: { kind: "html", tag: "div" } } } } } };
    expect(shellIssues(noOutlet)).toContain(`shell page "shell" needs exactly one "outlet" layout node, where pages render`);
    expect(shellIssues({ ...app, shell: "missing" })).toContain(`shell: unknown page "missing"`);
  });
});

describe("links to the current page", () => {
  const current = { id: "workers", intentId: "open-workers" };
  it("match a navigate to it, or the intent it was built for", () => {
    expect(leadsTo({ name: "navigate", params: { page: "workers" } }, current)).toBe(true);
    expect(leadsTo({ name: "intent", params: { id: "open-workers", prompt: "Workers", open: "page" } }, current)).toBe(true);
    expect(leadsTo({ name: "navigate", params: { page: "home" } }, current)).toBe(false);
    expect(leadsTo({ name: "intent", params: { id: "open-workers", prompt: "Workers" } }, current)).toBe(false);
  });
});

describe("app-wide params (ADR 0025)", () => {
  const app = (): Workspace => {
    const base = blankApp("Home");
    return { ...base, pages: { ...base.pages, shell: { ...base.pages.shell!, params: { account: { description: "Account", optional: true } } } } };
  };

  it("every page accepts them, and they're carried to the next page", () => {
    const workspace = app();
    const routed = withAppParams(workspace, workspace.pages.home);
    expect(pickRoute(routed, { account: "a2", extra: "x" })).toEqual({ account: "a2" });
    expect(appValues(workspace, { account: "a2", q: "y" })).toEqual({ account: "a2" });
    expect(documentIssues(workspace)).toEqual([]);
  });

  it("must be optional, and pages can't redeclare them", () => {
    const workspace = app();
    const required: Workspace = { ...workspace, pages: { ...workspace.pages, shell: { ...workspace.pages.shell!, params: { account: { description: "Account", optional: false } } } } };
    expect(shellIssues(required).some((issue) => issue.includes("must be optional"))).toBe(true);
    const redeclared: Workspace = { ...workspace, pages: { ...workspace.pages, home: { ...workspace.pages.home!, params: { account: { description: "Account", optional: true } } } } };
    expect(shellIssues(redeclared).some((issue) => issue.includes("already app-wide"))).toBe(true);
  });

  it("compose sets them, creating the shell if needed, and shell blocks may write them", () => {
    const switcher = {
      ...navBlock,
      id: "switch",
      root: "pick",
      nodes: { pick: { type: "Select", props: { options: ["a1", "a2"], bind: "/route/account" } } },
    };
    const { workspace, issues } = applyComposeChanges(
      blankWorkspace("Home"),
      "home",
      ComposeChangesSchema.parse({ ...withNav, shell: { ...withNav.shell, newBlocks: [switcher] }, shellParams: { account: { description: "Account", optional: true } } }),
    );
    expect(issues).toEqual([]);
    expect(Object.keys(workspace.pages.shell!.params)).toEqual(["account"]);
    expect(routeWriteIssues(switcher, Object.keys(appParams(workspace)))).toEqual([]);
    expect(routeWriteIssues(switcher, [])).toHaveLength(1);
  });

  it("reload shell blocks that read them when the route changes", () => {
    const workspace = app();
    const reads = { ...navBlock, id: "acct", page: "shell", slot: "outlet", ui: {}, frame: { style: "plain" as const, title: false, sources: false, freshness: false }, inputs: {}, view: { expr: "{ 'a': $route.account }", schema: {} } };
    expect(routeDependentBlocks({ ...workspace, blocks: { acct: reads } }, "home")).toEqual(["acct"]);
  });
});
