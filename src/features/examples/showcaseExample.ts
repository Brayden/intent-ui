import type { z } from "zod";
import { CATALOG_VERSION, WorkspaceSchema } from "../../../shared/spec";

/*
 * The showcase workspace: an edge-analytics dashboard for a fictional company, built only from
 * catalog components and demo data (local sources), to show what generated pages can look like.
 * Every number on screen comes from a view expression over its sources, and the time range in the
 * URL (?range=7d) changes what every block shows.
 */

/** 28 days of deterministic, realistic-looking traffic, ending on the day before the demo date. */
const DAYS = 28;
const daily = Array.from({ length: DAYS }, (_, i) => {
  const date = new Date(Date.UTC(2026, 9, 18 + i)); // Oct 18 → Nov 14, 2026
  const weekday = date.getUTCDay();
  const weekend = weekday === 0 || weekday === 6 ? 0.78 : 1;
  const trend = 1 + i * 0.012;
  const wave = 1 + 0.06 * Math.sin(i * 1.3);
  const requests = Math.round(1_480_000 * weekend * trend * wave);
  const incident = i === 23 ? 3.4 : 1; // a bad deploy, rolled back the next day
  const errors = Math.round(requests * 0.0021 * incident * (1 + 0.15 * Math.cos(i)));
  return {
    day: date.toISOString().slice(0, 10),
    requests,
    errors,
    cached: Math.round(requests * (0.71 + 0.04 * Math.sin(i / 3))),
    p95: Math.round(142 + 18 * Math.sin(i / 2) + (incident > 1 ? 160 : 0)),
    bytes: Math.round(requests * 38_000 * wave),
  };
});

const workers = [
  { name: "api-gateway", status: "Healthy", route: "api.acme.dev/*", requests: 18_400_000, errorRate: 0.0012, p95: 96, cpuMs: 4.1, deployed: "2026-11-14T16:20:00Z", region: "Smart Placement" },
  { name: "image-resizer", status: "Healthy", route: "img.acme.dev/*", requests: 9_120_000, errorRate: 0.0008, p95: 212, cpuMs: 38.6, deployed: "2026-11-10T09:05:00Z", region: "Global" },
  { name: "auth", status: "Degraded", route: "acme.dev/auth/*", requests: 6_310_000, errorRate: 0.0148, p95: 388, cpuMs: 11.2, deployed: "2026-11-14T22:41:00Z", region: "Global" },
  { name: "checkout", status: "Healthy", route: "acme.dev/checkout/*", requests: 2_870_000, errorRate: 0.0021, p95: 174, cpuMs: 9.8, deployed: "2026-11-12T13:30:00Z", region: "Smart Placement" },
  { name: "search", status: "Failing", route: "acme.dev/search*", requests: 1_940_000, errorRate: 0.061, p95: 1_240, cpuMs: 52.3, deployed: "2026-11-15T07:58:00Z", region: "Global" },
  { name: "cron-cleanup", status: "Healthy", route: "Cron: every hour", requests: 672, errorRate: 0, p95: 2_100, cpuMs: 410.0, deployed: "2026-10-30T18:00:00Z", region: "Global" },
];

const flows = [
  { from: "Visitors", to: "Cache hit", requests: 27_100_000 },
  { from: "Visitors", to: "Cache miss", requests: 11_200_000 },
  { from: "Cache miss", to: "api-gateway", requests: 6_300_000 },
  { from: "Cache miss", to: "image-resizer", requests: 2_100_000 },
  { from: "Cache miss", to: "auth", requests: 1_700_000 },
  { from: "Cache miss", to: "search", requests: 1_100_000 },
  { from: "api-gateway", to: "D1", requests: 3_900_000 },
  { from: "api-gateway", to: "KV", requests: 2_400_000 },
  { from: "auth", to: "KV", requests: 1_700_000 },
];

const pops = [
  { city: "Ashburn", code: "IAD", lat: 39.04, lng: -77.49, requests: 7_900_000 },
  { city: "San Jose", code: "SJC", lat: 37.34, lng: -121.89, requests: 6_200_000 },
  { city: "Frankfurt", code: "FRA", lat: 50.11, lng: 8.68, requests: 5_400_000 },
  { city: "London", code: "LHR", lat: 51.51, lng: -0.13, requests: 4_800_000 },
  { city: "Singapore", code: "SIN", lat: 1.35, lng: 103.82, requests: 3_100_000 },
  { city: "Tokyo", code: "NRT", lat: 35.68, lng: 139.69, requests: 2_900_000 },
  { city: "São Paulo", code: "GRU", lat: -23.55, lng: -46.63, requests: 1_700_000 },
  { city: "Sydney", code: "SYD", lat: -33.87, lng: 151.21, requests: 1_300_000 },
];

const usage = { requests: 38_300_000, requestLimit: 50_000_000, cpuMs: 1_840_000_000, cpuLimit: 3_000_000_000, kvReads: 4_100_000, kvLimit: 10_000_000 };

/** The selected period (?range=7d or 14d, default 14d) and the period before it, for trends. */
const PERIOD = `$n := $route.range = "7d" ? 7 : 14;
  $cur := $filter($daily, function($v, $i) { $i >= $count($daily) - $n });
  $prev := $filter($daily, function($v, $i) { $i >= $count($daily) - 2 * $n and $i < $count($daily) - $n });
  $change := function($a, $b) { $b = 0 ? null : ($a - $b) / $b };`;

const spec: z.input<typeof WorkspaceSchema> = {
  specVersion: 0,
  catalogVersion: CATALOG_VERSION,
  pages: {
    overview: {
      id: "overview",
      title: "Edge overview",
      params: {
        range: { description: "Time range: 7d or 14d", optional: true },
        tab: { description: "Selected tab: workers, flow or regions", optional: true },
        q: { description: "Filter for the Workers table", optional: true },
      },
      layout: {
        root: "page",
        nodes: {
          page: { kind: "html", tag: "div", className: "mx-auto flex max-w-7xl flex-col gap-6 p-6", children: ["top", "alerts", "body"] },
          top: { kind: "html", tag: "header", className: "flex flex-wrap items-end justify-between gap-4", children: ["heading", "controls"] },
          heading: { kind: "slot", className: "flex flex-col gap-2" },
          controls: { kind: "slot", className: "flex items-end gap-2" },
          alerts: { kind: "slot", className: "flex flex-col gap-3" },
          body: { kind: "html", tag: "div", className: "grid grid-cols-1 gap-6", grid: { columns: { lg: "minmax(0, 1fr) 20rem" } }, children: ["main", "side"] },
          main: { kind: "slot", className: "flex min-w-0 flex-col gap-6" },
          side: { kind: "slot", className: "flex flex-col gap-6" },
        },
      },
    },
  },
  sources: {
    daily: { kind: "local", id: "daily", key: "day", data: daily },
    workers: { kind: "local", id: "workers", key: "name", data: workers },
    flows: { kind: "local", id: "flows", data: flows },
    pops: { kind: "local", id: "pops", key: "code", data: pops },
    usage: { kind: "local", id: "usage", data: usage },
  },
  blocks: {
    heading: {
      id: "heading", page: "overview", slot: "heading", order: 0, frame: "plain",
      inputs: { w: "workers" },
      view: { expr: `{ "count": $count($w) }`, schema: {} },
      root: "s",
      nodes: {
        s: { type: "Stack", props: { gap: "sm" }, children: ["crumbs", "title", "sub"] },
        crumbs: { type: "Breadcrumbs", props: { size: "sm" }, children: ["c1", "c2"] },
        c1: { type: "Crumb", props: { label: "Acme", icon: "house" } },
        c2: { type: "Crumb", props: { label: "Edge overview" } },
        title: { type: "Text", props: { text: "Edge overview", variant: "heading1" } },
        sub: { type: "Text", props: { text: { path: "/count" }, prefix: "Traffic, errors and usage across ", suffix: " Workers (demo data).", variant: "secondary" } },
      },
    },
    controls: {
      id: "controls", page: "overview", slot: "controls", order: 0, frame: "plain",
      view: { expr: "{}", schema: {} },
      root: "s",
      nodes: {
        s: { type: "Stack", props: { direction: "row", gap: "sm", align: "end" }, children: ["range", "refresh"] },
        range: { type: "Select", props: { bind: "/route/range", placeholder: "Last 14 days", size: "base", options: [{ label: "Last 7 days", value: "7d" }, { label: "Last 14 days", value: "14d" }] } },
        refresh: { type: "Button", props: { label: "Refresh", icon: "arrows-clockwise", iconOnly: true }, action: { name: "refresh" } },
      },
    },
    alert: {
      id: "alert", page: "overview", slot: "alerts", order: 0, frame: "plain",
      inputs: { w: "workers" },
      view: { expr: `( $bad := $w[status = "Failing"]; { "count": $count($bad), "title": $count($bad) = 1 ? "search is failing" : $count($bad) & " Workers are failing", "detail": $join($bad.(name & ": " & $formatNumber(errorRate * 100, "0.0") & "% errors, p95 " & $formatNumber(p95, "#,##0") & " ms"), " · ") } )`, schema: {} },
      root: "b",
      nodes: {
        b: { type: "Banner", props: { title: { path: "/title" }, description: { path: "/detail" }, variant: "error", icon: "warning-circle" }, visible: { path: "/count" }, children: ["logs"] },
        logs: { type: "Button", props: { label: "View Workers", size: "sm" }, action: { name: "set", params: { path: "/route/tab", value: "workers" } } },
      },
    },
    kpis: {
      id: "kpis", page: "overview", slot: "main", order: 0, frame: "plain",
      inputs: { daily: "daily" },
      view: {
        expr: `( ${PERIOD}
  $req := $sum($cur.requests); $preq := $sum($prev.requests);
  $err := $sum($cur.errors) / $req; $perr := $sum($prev.errors) / $preq;
  $p95 := $average($cur.p95); $pp95 := $average($prev.p95);
  $hit := $sum($cur.cached) / $req; $phit := $sum($prev.cached) / $preq;
  { "requests": $req, "requestsChange": $change($req, $preq),
    "errorRate": $err, "errorChange": $change($err, $perr),
    "p95": $p95, "p95Change": $change($p95, $pp95),
    "hitRate": $hit, "hitChange": $change($hit, $phit) } )`,
        schema: {},
      },
      root: "g",
      nodes: {
        g: { type: "Grid", props: { variant: "4up" }, children: ["s1", "s2", "s3", "s4"] },
        s1: { type: "Stat", props: { label: "Requests", value: { path: "/requests" }, format: "compact", change: { path: "/requestsChange" }, icon: "activity" } },
        s2: { type: "Stat", props: { label: "Error rate", value: { path: "/errorRate" }, format: "percent", change: { path: "/errorChange" }, goodWhen: "down", icon: "warning" } },
        s3: { type: "Stat", props: { label: "p95 latency", value: { path: "/p95" }, format: "duration", change: { path: "/p95Change" }, goodWhen: "down", icon: "clock" } },
        s4: { type: "Stat", props: { label: "Cache hit rate", value: { path: "/hitRate" }, format: "percent", change: { path: "/hitChange" }, icon: "lightning" } },
      },
    },
    traffic: {
      id: "traffic", page: "overview", slot: "main", order: 1, title: "Traffic",
      inputs: { daily: "daily" },
      view: { expr: `( ${PERIOD} { "days": $cur.{ "day": day, "requests": requests, "cached": cached, "errors": errors } } )`, schema: {} },
      fields: { days: { label: "Requests per day", definition: "All requests to Acme's Workers, and how many were served from cache", requires: ["daily"] } },
      root: "chart",
      nodes: {
        chart: { type: "TimeseriesChart", props: { rows: { path: "/days" }, timeField: "day", series: [{ field: "requests", label: "Requests", color: "blue" }, { field: "cached", label: "Served from cache", color: "teal" }], height: 260, format: "compact" } },
      },
    },
    breakdown: {
      id: "breakdown", page: "overview", slot: "main", order: 2, frame: "plain",
      inputs: { w: "workers" },
      view: { expr: `{ "top": [$sort($w, function($a, $b) { $a.requests < $b.requests })[[0..4]].{ "name": name, "requests": requests }], "status": [$distinct($w.status).( $s := $; { "status": $s, "count": $count($w[status = $s]) } )] }`, schema: {} },
      root: "g",
      nodes: {
        g: { type: "Grid", props: { variant: "2-1" }, children: ["topCard", "statusCard"] },
        topCard: { type: "LayerCard", props: { title: "Top Workers by requests", icon: "chart-bar" }, children: ["top"] },
        top: { type: "CategoryChart", props: { rows: { path: "/top" }, categoryField: "name", series: [{ field: "requests", label: "Requests" }], type: "horizontal", height: 220 } },
        statusCard: { type: "LayerCard", props: { title: "Health", icon: "pulse" }, children: ["donut"] },
        donut: { type: "CategoryChart", props: { rows: { path: "/status" }, categoryField: "status", series: [{ field: "count" }], type: "donut", height: 220 } },
      },
    },
    details: {
      id: "details", page: "overview", slot: "main", order: 3, frame: "plain",
      inputs: { w: "workers", flows: "flows", pops: "pops" },
      view: {
        expr: `( $q := $lowercase($route.q);
  $hit := $sum($flows[from = "Visitors" and to = "Cache hit"].requests) / $sum($flows[from = "Visitors"].requests);
  { "workers": [$q ? $w[$contains($lowercase(name), $q) or $contains($lowercase(route), $q)] : $w],
    "flows": $flows, "pops": $pops,
    "visitors": $formatNumber($sum($flows[from = "Visitors"].requests) / 1000000, "0.0") & "M requests",
    "hit": $formatNumber($hit * 100, "0") & "% from cache" } )`,
        schema: {},
      },
      root: "tabs",
      nodes: {
        tabs: { type: "Tabs", props: { bind: "/route/tab" }, children: ["tWorkers", "tFlow", "tRegions"] },
        tWorkers: { type: "TabPanel", props: { label: "Workers", value: "workers" }, children: ["toolbar", "table"] },
        toolbar: { type: "Toolbar", props: {}, children: ["q", "deploy"] },
        q: { type: "TextInput", props: { placeholder: "Filter Workers", bind: "/route/q", live: true, type: "search", icon: "magnifying-glass" } },
        deploy: { type: "Button", props: { label: "Create Worker", variant: "primary", icon: "plus" }, action: { name: "intent", params: { id: "create-worker", prompt: "Create a new Worker from a template" } } },
        table: { type: "DataTable", props: { rows: { path: "/workers" }, rowKey: "name", emptyTitle: "No Workers match" }, children: ["cName", "cStatus", "cReq", "cErr", "cP95", "cDeployed", "cMenu"] },
        cName: { type: "DataColumn", props: { header: "Worker", field: "name", subField: "route" } },
        cStatus: { type: "DataColumn", props: { header: "Status" }, children: ["status"] },
        status: { type: "Badge", props: { text: { path: "$item/status" }, appearance: "dot", variantMap: { Healthy: "success", Degraded: "warning", Failing: "error" } } },
        cReq: { type: "DataColumn", props: { header: "Requests (28d)", field: "requests", format: "compact", align: "right" } },
        cErr: { type: "DataColumn", props: { header: "Error rate", field: "errorRate", format: "percent", align: "right" } },
        cP95: { type: "DataColumn", props: { header: "p95", field: "p95", format: "duration", align: "right" } },
        cDeployed: { type: "DataColumn", props: { header: "Last deploy", field: "deployed", format: "relative" } },
        cMenu: { type: "DataColumn", props: { align: "right" }, children: ["menu"] },
        menu: { type: "ActionMenu", props: { label: "Worker actions" }, children: ["mLogs", "mRollback", "mDelete"] },
        mLogs: { type: "MenuItem", props: { label: "View logs", icon: "file-text" }, action: { name: "intent", params: { id: "worker-logs", prompt: "Show this Worker's recent logs", item: { path: "$item/name" } } } },
        mRollback: { type: "MenuItem", props: { label: "Roll back", icon: "arrows-clockwise" }, action: { name: "intent", params: { id: "worker-rollback", prompt: "Roll this Worker back to its previous deployment", item: { path: "$item/name" } } } },
        mDelete: { type: "MenuItem", props: { label: "Delete", icon: "trash", variant: "danger" }, action: { name: "intent", params: { id: "worker-delete", prompt: "Delete this Worker", item: { path: "$item/name" } } } },
        tFlow: { type: "TabPanel", props: { label: "Request path", value: "flow" }, children: ["flowCard", "sankey"] },
        flowCard: { type: "Surface", props: { padding: "lg" }, children: ["flow"] },
        flow: { type: "Flow", props: {}, children: ["fVisitors", "fCache", "fWorkers", "fStorage"] },
        fVisitors: { type: "FlowStep", props: { title: "Visitors", description: { path: "/visitors" }, icon: "globe" } },
        fCache: { type: "FlowStep", props: { title: "Cache", description: { path: "/hit" }, icon: "lightning" } },
        fWorkers: { type: "FlowParallel", props: {}, children: ["fApi", "fImg", "fAuth"] },
        fApi: { type: "FlowStep", props: { title: "api-gateway", icon: "code" } },
        fImg: { type: "FlowStep", props: { title: "image-resizer", icon: "code" } },
        fAuth: { type: "FlowStep", props: { title: "auth", icon: "shield-check" } },
        fStorage: { type: "FlowStep", props: { title: "D1 and KV", description: "8M reads", icon: "database" } },
        sankey: { type: "SankeyChart", props: { rows: { path: "/flows" }, sourceField: "from", targetField: "to", valueField: "requests", height: 340 } },
        tRegions: { type: "TabPanel", props: { label: "Regions", value: "regions" }, children: ["regionsGrid"] },
        regionsGrid: { type: "Grid", props: { variant: "side-by-side" }, children: ["globe", "popTable"] },
        globe: { type: "GlobeMap", props: { rows: { path: "/pops" }, latitudeField: "lat", longitudeField: "lng", labelField: "city", descriptionField: "code", height: 340 } },
        popTable: { type: "DataTable", props: { rows: { path: "/pops" }, rowKey: "code" }, children: ["pCity", "pReq"] },
        pCity: { type: "DataColumn", props: { header: "Data center", field: "city", subField: "code" } },
        pReq: { type: "DataColumn", props: { header: "Requests", field: "requests", format: "compact", align: "right" } },
      },
    },
    usage: {
      id: "usage", page: "overview", slot: "side", order: 0, title: "Plan usage",
      inputs: { u: "usage" },
      view: { expr: `$u`, schema: {} },
      root: "s",
      nodes: {
        s: { type: "Stack", props: { gap: "lg" }, children: ["m1", "m2", "m3", "plan"] },
        m1: { type: "Meter", props: { label: "Requests", value: { path: "/requests" }, max: { path: "/requestLimit" }, format: "compact" } },
        m2: { type: "Meter", props: { label: "CPU time", value: { path: "/cpuMs" }, max: { path: "/cpuLimit" }, format: "duration" } },
        m3: { type: "Meter", props: { label: "KV reads", value: { path: "/kvReads" }, max: { path: "/kvLimit" }, format: "compact" } },
        plan: { type: "Stack", props: { direction: "row", justify: "between", align: "center" }, children: ["planName", "upgrade"] },
        planName: { type: "Badge", props: { text: "Workers Paid", variant: "blue" } },
        upgrade: { type: "Link", props: { text: "Compare plans", href: "https://developers.cloudflare.com/workers/platform/pricing/" } },
      },
    },
    account: {
      id: "account", page: "overview", slot: "side", order: 1, title: "Account",
      view: { expr: "{}", schema: {} },
      root: "s",
      nodes: {
        s: { type: "Stack", props: { gap: "base" }, children: ["idLabel", "id", "subLabel", "sub"] },
        idLabel: { type: "Label", props: { text: "Account ID", tooltip: "Use it with Wrangler and the API." } },
        id: { type: "ClipboardText", props: { text: "7a3f19c0e4b24d0f9c1e5a2b8d6f4c31", size: "sm" } },
        subLabel: { type: "Label", props: { text: "workers.dev subdomain" } },
        sub: { type: "InlineCopyText", props: { text: "acme.workers.dev" } },
      },
    },
    next: {
      id: "next", page: "overview", slot: "side", order: 2, frame: "plain",
      view: { expr: "{}", schema: {} },
      root: "c",
      nodes: {
        c: { type: "LayerCard", props: { title: "Next step", icon: "rocket" }, children: ["t", "code"] },
        t: { type: "Text", props: { text: "Add a custom domain to checkout so it's served from acme.dev.", variant: "secondary", size: "sm" } },
        code: { type: "Code", props: { code: "wrangler deploy --route acme.dev/checkout/*", lang: "bash" } },
      },
    },
  },
};

export const showcaseExample = WorkspaceSchema.parse(spec);
