import { z } from "zod";
import type { CatalogSpec } from "../types";
import { BindSchema, IconSchema } from "./common";

/* Kumo layout and navigation: grids, cards, sections, tabs, side navigation, toolbars. */

export const GridPropsSchema = z.object({
  variant: z.enum(["2up", "side-by-side", "2-1", "1-2", "1-3up", "3up", "4up", "6up", "1-2-4up"]).default("3up"),
  gap: z.enum(["none", "sm", "base", "lg"]).default("base"),
});
export type GridProps = z.infer<typeof GridPropsSchema>;
export const gridSpec: CatalogSpec = {
  type: "Grid",
  description:
    "A responsive grid of its children (one column on phones). `variant`: 2up/3up/4up/6up equal columns; 2-1 or 1-2 for a main + side column; 1-3up for a feature + three; 1-2-4up for stat rows. Best for rows of Stats, Surfaces or cards.",
  props: GridPropsSchema,
  children: "any",
  example: {
    root: "g",
    nodes: {
      g: { type: "Grid", props: { variant: "3up" }, children: ["s1", "s2", "s3"] },
      s1: { type: "Stat", props: { label: "Requests", value: 1_240_000, format: "compact" } },
      s2: { type: "Stat", props: { label: "Errors", value: 312, format: "number" } },
      s3: { type: "Stat", props: { label: "Workers", value: 12 } },
    },
  },
};

export const SurfacePropsSchema = z.object({
  variant: z.enum(["raised", "flat"]).default("raised"),
  padding: z.enum(["none", "sm", "base", "lg"]).default("base"),
});
export type SurfacePropsType = z.infer<typeof SurfacePropsSchema>;
export const surfaceSpec: CatalogSpec = {
  type: "Surface",
  description: "A themed panel (card) around its children. Use for groups inside a block, e.g. one card per item in a Grid.",
  props: SurfacePropsSchema,
  children: "any",
  example: {
    root: "s",
    nodes: {
      s: { type: "Surface", props: {}, children: ["st"] },
      st: { type: "Stack", props: { gap: "sm" }, children: ["t", "d"] },
      t: { type: "Text", props: { text: "api-gateway", variant: "heading3" } },
      d: { type: "Text", props: { text: "Deployed 2 hours ago", variant: "secondary", size: "sm" } },
    },
  },
};

export const LayerCardPropsSchema = z.object({
  title: z.unknown(),
  icon: IconSchema.optional(),
});
export type LayerCardProps = z.infer<typeof LayerCardPropsSchema>;
export const layerCardSpec: CatalogSpec = {
  type: "LayerCard",
  description: "A card with a titled header layer above its body (children). Good for feature or resource summaries.",
  props: LayerCardPropsSchema,
  children: "any",
  action: "fired from an arrow button in the header, when the node has an action (e.g. `navigate` to details).",
  example: {
    root: "c",
    nodes: {
      c: { type: "LayerCard", props: { title: "Next steps", icon: "rocket" }, children: ["t"], action: { name: "refresh" } },
      t: { type: "Text", props: { text: "Connect a domain and add a route for your Worker.", variant: "secondary" } },
    },
  },
};

export const CollapsiblePropsSchema = z.object({
  title: z.unknown(),
  defaultOpen: z.boolean().default(false),
  /** Keep open/closed in UI state (e.g. "/ui/advancedOpen"), so it's remembered. */
  bind: z.string().regex(/^\/ui\//).optional(),
});
export type CollapsibleProps = z.infer<typeof CollapsiblePropsSchema>;
export const collapsibleSpec: CatalogSpec = {
  type: "Collapsible",
  description: "A section that opens and closes under its title, e.g. advanced settings or FAQ entries. Children are its content.",
  props: CollapsiblePropsSchema,
  children: "any",
  example: {
    root: "c",
    nodes: {
      c: { type: "Collapsible", props: { title: "Advanced settings", defaultOpen: true }, children: ["t"] },
      t: { type: "Text", props: { text: "Compatibility flags and placement.", variant: "secondary" } },
    },
  },
};

export const TabsPropsSchema = z.object({
  variant: z.enum(["segmented", "underline"]).default("underline"),
  /** Where the selected tab's value lives; omit for local state. "/route/<param>" makes tabs linkable. */
  bind: BindSchema.optional(),
});
export type TabsProps = z.infer<typeof TabsPropsSchema>;
export const tabsSpec: CatalogSpec = {
  type: "Tabs",
  description:
    "Tabs over TabPanel children: shows the selected panel's children. `underline` for page sections, `segmented` for switching views of one thing. Bind to /route/<param> so the tab is in the URL, or /ui/... to remember it.",
  props: TabsPropsSchema,
  children: { only: "TabPanel" },
  action: "fired after the tab changes.",
  example: {
    root: "t",
    nodes: {
      t: { type: "Tabs", props: {}, children: ["p1", "p2"] },
      p1: { type: "TabPanel", props: { label: "Overview", value: "overview" }, children: ["a"] },
      p2: { type: "TabPanel", props: { label: "Settings", value: "settings" }, children: ["b"] },
      a: { type: "Text", props: { text: "Requests are up 12% this week." } },
      b: { type: "Text", props: { text: "Settings go here.", variant: "secondary" } },
    },
  },
};

export const TabPanelPropsSchema = z.object({ label: z.string(), value: z.string() });
export type TabPanelProps = z.infer<typeof TabPanelPropsSchema>;
export const tabPanelSpec: CatalogSpec = {
  type: "TabPanel",
  description: "One tab of Tabs: its `label`, its `value` (stored when selected), and its content as children.",
  props: TabPanelPropsSchema,
  parent: "Tabs",
  children: "any",
};

export const SidebarPropsSchema = z.object({
  /** Where the selected item's value lives; omit for local state. */
  bind: BindSchema.optional(),
  title: z.string().optional(),
});
export type SidebarProps = z.infer<typeof SidebarPropsSchema>;
export const sidebarSpec: CatalogSpec = {
  type: "Sidebar",
  description:
    "Side navigation inside a block: SidebarItem children on the left, the selected item's children on the right. For settings-style pages with several sections. Bind to /route/<param> to put the section in the URL.",
  props: SidebarPropsSchema,
  children: { only: "SidebarItem" },
  action: "fired after the selection changes.",
  example: {
    root: "s",
    nodes: {
      s: { type: "Sidebar", props: { title: "Settings" }, children: ["i1", "i2"] },
      i1: { type: "SidebarItem", props: { label: "General", value: "general", icon: "gear" }, children: ["a"] },
      i2: { type: "SidebarItem", props: { label: "Security", value: "security", icon: "shield-check" }, children: ["b"] },
      a: { type: "Text", props: { text: "Name, region and compatibility date." } },
      b: { type: "Text", props: { text: "Access policies and API tokens." } },
    },
  },
};

export const SidebarItemPropsSchema = z.object({
  label: z.string(),
  value: z.string(),
  icon: IconSchema.optional(),
  /** A count or status beside the label. */
  badge: z.unknown().optional(),
});
export type SidebarItemProps = z.infer<typeof SidebarItemPropsSchema>;
export const sidebarItemSpec: CatalogSpec = {
  type: "SidebarItem",
  description: "One section of a Sidebar: label, icon, optional badge, and its content as children.",
  props: SidebarItemPropsSchema,
  parent: "Sidebar",
  children: "any",
};

export const ToolbarPropsSchema = z.object({});
export const toolbarSpec: CatalogSpec = {
  type: "Toolbar",
  description: "A row of controls (a search TextInput, Buttons, a Select) with keyboard navigation between them. Good above a table.",
  props: ToolbarPropsSchema,
  children: "any",
  example: {
    root: "t",
    nodes: {
      t: { type: "Toolbar", props: {}, children: ["q", "b"] },
      q: { type: "TextInput", props: { placeholder: "Search Workers", bind: "/ui/q", type: "search", icon: "magnifying-glass" } },
      b: { type: "Button", props: { label: "Create", variant: "primary", icon: "plus" }, action: { name: "refresh" } },
    },
  },
};

export const ButtonGroupPropsSchema = z.object({ label: z.string().describe("Accessible name for the group.") });
export type ButtonGroupProps = z.infer<typeof ButtonGroupPropsSchema>;
export const buttonGroupSpec: CatalogSpec = {
  type: "ButtonGroup",
  description:
    "Buttons joined into one control: a split button (the main action, then an ActionMenu of related ones; give both the same variant), Deploy | Rollback, or view switches.",
  props: ButtonGroupPropsSchema,
  children: { only: ["Button", "ActionMenu"] },
  example: {
    root: "g",
    nodes: {
      g: { type: "ButtonGroup", props: { label: "Deploy" }, children: ["a", "m"] },
      a: { type: "Button", props: { label: "Deploy", variant: "primary", icon: "rocket" }, action: { name: "refresh" } },
      m: { type: "ActionMenu", props: { label: "More deploy options", variant: "primary" }, children: ["s", "r"] },
      s: { type: "MenuItem", props: { label: "Deploy to staging" }, action: { name: "refresh" } },
      r: { type: "MenuItem", props: { label: "Roll back", icon: "arrows-clockwise" }, action: { name: "refresh" } },
    },
  },
};

export const MenuBarPropsSchema = z.object({ bind: BindSchema.optional() });
export type MenuBarProps = z.infer<typeof MenuBarPropsSchema>;
export const menuBarSpec: CatalogSpec = {
  type: "MenuBar",
  description: "A compact row of icon buttons where one is active, e.g. switching a view between list, grid and chart. Children are MenuBarItem nodes.",
  props: MenuBarPropsSchema,
  children: { only: "MenuBarItem" },
  action: "fired after the active item changes.",
  example: {
    root: "m",
    nodes: {
      m: { type: "MenuBar", props: { bind: "/ui/view" }, children: ["a", "b"] },
      a: { type: "MenuBarItem", props: { icon: "list", tooltip: "List", value: "list" } },
      b: { type: "MenuBarItem", props: { icon: "chart-bar", tooltip: "Chart", value: "chart" } },
    },
    ui: { view: "list" },
  },
};

export const MenuBarItemPropsSchema = z.object({ icon: IconSchema, tooltip: z.string(), value: z.string() });
export type MenuBarItemProps = z.infer<typeof MenuBarItemPropsSchema>;
export const menuBarItemSpec: CatalogSpec = {
  type: "MenuBarItem",
  description: "One icon button of a MenuBar: `icon`, a `tooltip` (its accessible name), and the `value` stored when chosen.",
  props: MenuBarItemPropsSchema,
  parent: "MenuBar",
};

export const TableOfContentsPropsSchema = z.object({
  title: z.string().default("On this page"),
  items: z.unknown().describe("[{ \"label\", \"value\" }] or bound with a path."),
  bind: BindSchema.optional(),
});
export type TableOfContentsProps = z.infer<typeof TableOfContentsPropsSchema>;
export const tableOfContentsSpec: CatalogSpec = {
  type: "TableOfContents",
  description: "A vertical list of sections with the active one marked. Binds the chosen item's value; pair with `visible` on sections, or use it to pick which record to show.",
  props: TableOfContentsPropsSchema,
  action: "fired when an item is chosen; `$item` is that item.",
  example: {
    root: "t",
    nodes: { t: { type: "TableOfContents", props: { items: [{ label: "Overview", value: "overview" }, { label: "Usage", value: "usage" }, { label: "Settings", value: "settings" }], bind: "/ui/section" } } },
    ui: { section: "usage" },
  },
};

export const FlowPropsSchema = z.object({ orientation: z.enum(["horizontal", "vertical"]).default("horizontal") });
export type FlowProps = z.infer<typeof FlowPropsSchema>;
export const flowSpec: CatalogSpec = {
  type: "Flow",
  description:
    "A diagram of steps joined by connectors, e.g. how a request travels (Client → Cache → Worker → Database). Children are FlowStep nodes in order, or FlowParallel for steps that branch side by side.",
  props: FlowPropsSchema,
  children: "any",
  example: {
    root: "f",
    nodes: {
      f: { type: "Flow", props: {}, children: ["a", "b", "p", "d"] },
      a: { type: "FlowStep", props: { title: "Request", icon: "globe" } },
      b: { type: "FlowStep", props: { title: "Cache", description: "78% hit rate", icon: "lightning" } },
      p: { type: "FlowParallel", props: {}, children: ["w1", "w2"] },
      w1: { type: "FlowStep", props: { title: "api-gateway", icon: "code" } },
      w2: { type: "FlowStep", props: { title: "image-resizer", icon: "code" } },
      d: { type: "FlowStep", props: { title: "D1 database", icon: "database" } },
    },
  },
};

export const FlowStepPropsSchema = z.object({
  title: z.unknown(),
  description: z.unknown().optional(),
  icon: IconSchema.optional(),
});
export type FlowStepProps = z.infer<typeof FlowStepPropsSchema>;
export const flowStepSpec: CatalogSpec = {
  type: "FlowStep",
  description: "One step in a Flow: a title, an optional description (often bound to a metric) and an icon.",
  props: FlowStepPropsSchema,
  parent: ["Flow", "FlowParallel"],
  action: "fired when the step is clicked.",
};

export const flowParallelSpec: CatalogSpec = {
  type: "FlowParallel",
  description: "Steps of a Flow that happen side by side; children are FlowStep nodes.",
  props: z.object({}),
  parent: "Flow",
  children: { only: "FlowStep" },
};

export const layoutSpecs: CatalogSpec[] = [
  flowSpec, flowStepSpec, flowParallelSpec,
  gridSpec, surfaceSpec, layerCardSpec, collapsibleSpec, tabsSpec, tabPanelSpec, sidebarSpec, sidebarItemSpec,
  toolbarSpec, buttonGroupSpec, menuBarSpec, menuBarItemSpec, tableOfContentsSpec,
];
