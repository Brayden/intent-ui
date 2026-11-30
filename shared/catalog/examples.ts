import type { CatalogExample } from "./types";

/**
 * Examples for the original catalog types (newer types carry theirs in their spec). Rendered by
 * the catalog gallery and checked by tests.
 */
const team = [
  { id: "emp_1", name: "Ana Kim", title: "Staff Engineer", email: "ana@acme.dev", status: "Active", prs: 7 },
  { id: "emp_2", name: "Ravi Patel", title: "Senior Engineer", email: "ravi@acme.dev", status: "Active", prs: 4 },
  { id: "emp_3", name: "Mei Lin", title: "Product Designer", email: "mei@acme.dev", status: "Away", prs: 1 },
];

export const LEGACY_EXAMPLES: Record<string, CatalogExample> = {
  Text: {
    root: "s",
    nodes: {
      s: { type: "Stack", props: { gap: "sm" }, children: ["h", "b", "m"] },
      h: { type: "Text", props: { text: "Workers overview", variant: "heading2" } },
      b: { type: "Text", props: { text: { path: "/requests" }, format: "compact", suffix: " requests in the last 24 hours", variant: "secondary" } },
      m: { type: "Text", props: { text: "api-gateway.acme.workers.dev", variant: "mono" } },
    },
    data: { requests: 1_240_000 },
  },
  Badge: {
    root: "r",
    nodes: {
      r: { type: "Stack", props: { direction: "row", gap: "sm", wrap: true }, children: ["a", "b", "c", "d", "e"] },
      a: { type: "Badge", props: { text: "Healthy", variant: "success", appearance: "dot" } },
      b: { type: "Badge", props: { text: "Degraded", variant: "warning", appearance: "dot" } },
      c: { type: "Badge", props: { text: "Failing", variant: "error", appearance: "dot" } },
      d: { type: "Badge", props: { text: "Production", variant: "blue" } },
      e: { type: "Badge", props: { text: "Beta", variant: "beta" } },
    },
  },
  Button: {
    root: "r",
    nodes: {
      r: { type: "Stack", props: { direction: "row", gap: "sm", wrap: true }, children: ["a", "b", "c", "d"] },
      a: { type: "Button", props: { label: "Deploy", variant: "primary", icon: "rocket" }, action: { name: "refresh" } },
      b: { type: "Button", props: { label: "Refresh", icon: "arrows-clockwise" }, action: { name: "refresh" } },
      c: { type: "Button", props: { label: "Delete", variant: "secondary-destructive", icon: "trash" }, action: { name: "refresh" } },
      d: { type: "Button", props: { label: "Settings", icon: "gear", iconOnly: true, variant: "ghost" }, action: { name: "refresh" } },
    },
  },
  Stat: {
    root: "g",
    nodes: {
      g: { type: "Grid", props: { variant: "3up" }, children: ["a", "b", "c"] },
      a: { type: "Stat", props: { label: "Requests", value: { path: "/requests" }, format: "compact", change: 0.12, icon: "activity" } },
      b: { type: "Stat", props: { label: "Error rate", value: 0.0042, format: "percent", change: -0.18, goodWhen: "down", icon: "warning" } },
      c: { type: "Stat", props: { label: "p95 latency", value: 184, format: "duration", change: 0.05, goodWhen: "down", hint: "Wall time, all Workers" } },
    },
    data: { requests: 1_240_000 },
  },
  Stack: {
    root: "s",
    nodes: {
      s: { type: "Stack", props: { direction: "row", justify: "between", align: "center" }, children: ["t", "b"] },
      t: { type: "Text", props: { text: "3 Workers selected" } },
      b: { type: "Button", props: { label: "Redeploy", size: "sm" }, action: { name: "refresh" } },
    },
  },
  DataTable: {
    root: "t",
    nodes: {
      t: { type: "DataTable", props: { rows: { path: "/team" }, rowKey: "id", selectionBind: "/ui/selected" }, children: ["c1", "c2", "c3", "c4"] },
      c1: { type: "DataColumn", props: { header: "Name", field: "name", subField: "title" } },
      c2: { type: "DataColumn", props: { header: "Email", field: "email" } },
      c3: { type: "DataColumn", props: { header: "Status" }, children: ["st"] },
      st: { type: "Badge", props: { text: { path: "$item/status" }, appearance: "dot", variantMap: { Active: "success", Away: "warning" } } },
      c4: { type: "DataColumn", props: { header: "Open PRs", field: "prs", format: "number", align: "right" } },
    },
    data: { team },
  },
  KeyValueList: {
    root: "k",
    nodes: {
      k: {
        type: "KeyValueList",
        props: {
          items: [
            { label: "Name", value: { path: "/w/name" } },
            { label: "Route", value: { path: "/w/route" } },
            { label: "Last deployed", value: { path: "/w/deployed" }, format: "relative" },
          ],
        },
      },
    },
    data: { w: { name: "api-gateway", route: "api.acme.com/*", deployed: "2026-11-15T08:00:00Z" } },
  },
  ActionMenu: {
    root: "m",
    nodes: {
      m: { type: "ActionMenu", props: { label: "Worker actions", trigger: "button" }, children: ["a", "b", "c"] },
      a: { type: "MenuItem", props: { label: "View logs", icon: "file-text" }, action: { name: "refresh" } },
      b: { type: "MenuItem", props: { label: "Rollback", icon: "arrows-clockwise" }, action: { name: "refresh" } },
      c: { type: "MenuItem", props: { label: "Delete Worker", icon: "trash", variant: "danger" }, action: { name: "refresh" } },
    },
  },
  Checkbox: { root: "c", nodes: { c: { type: "Checkbox", props: { label: "Include preview deployments", bind: "/ui/previews" } } } },
  TextInput: {
    root: "i",
    nodes: { i: { type: "TextInput", props: { label: "Worker name", bind: "/ui/name", placeholder: "my-worker", suffix: ".acme.workers.dev", description: "Lowercase letters, numbers and dashes." } } },
  },
  Popover: {
    root: "p",
    nodes: {
      p: { type: "Popover", props: { label: "Columns", title: "Show columns" }, children: ["a", "b"] },
      a: { type: "Checkbox", props: { label: "Email", bind: "/ui/hidden/email", invert: true } },
      b: { type: "Checkbox", props: { label: "Open PRs", bind: "/ui/hidden/prs", invert: true } },
    },
  },
  RecordForm: {
    root: "f",
    nodes: {
      f: {
        type: "RecordForm",
        props: { fields: [{ name: "name", label: "Name", value: "Ana Kim", required: true }, { name: "email", label: "Email", type: "email", value: "ana@acme.dev" }] },
        action: { name: "refresh" },
      },
    },
  },
  Dialog: {
    root: "s",
    nodes: {
      s: { type: "Stack", props: {}, children: ["open", "d"] },
      open: { type: "Button", props: { label: "Open dialog" }, action: { name: "set", params: { path: "/ui/open", value: true } } },
      d: { type: "Dialog", props: { title: "Delete api-gateway?", description: "This removes the Worker and its routes.", dismissLabel: "Cancel" }, visible: { path: "/ui/open" }, children: ["a"] },
      a: { type: "DialogAction", props: { label: "Delete", variant: "destructive" }, action: { name: "close" } },
    },
  },
};
