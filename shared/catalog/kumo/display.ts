import { z } from "zod";
import type { CatalogSpec } from "../types";
import { FormatSchema, IconSchema } from "./common";

/* Kumo display components: feedback, status, copyable values, links. */

export const BannerPropsSchema = z.object({
  title: z.unknown().optional(),
  description: z.unknown().optional(),
  variant: z.enum(["default", "alert", "error", "secondary"]).default("default"),
  icon: IconSchema.optional(),
});
export type BannerProps = z.infer<typeof BannerPropsSchema>;
export const bannerSpec: CatalogSpec = {
  type: "Banner",
  description: "A page or block level message: info (`default`), warning (`alert`), problem (`error`) or quiet (`secondary`). Children (Buttons) render as its actions.",
  props: BannerPropsSchema,
  children: "any",
  example: {
    root: "b",
    nodes: {
      b: { type: "Banner", props: { title: "2 Workers are failing health checks", description: "Error rate above 5% in the last hour.", variant: "alert", icon: "warning" }, children: ["view"] },
      view: { type: "Button", props: { label: "View Workers", size: "sm" }, action: { name: "refresh" } },
    },
  },
};

export const EmptyPropsSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  icon: IconSchema.optional(),
  size: z.enum(["sm", "base", "lg"]).default("base"),
  /** A shell command shown in a copyable block, e.g. "npx wrangler deploy". */
  commandLine: z.string().optional(),
});
export type EmptyProps = z.infer<typeof EmptyPropsSchema>;
export const emptySpec: CatalogSpec = {
  type: "Empty",
  description: "An empty state: icon, title, short description, optional command, and children (Buttons) as next steps. Use when a list or page has nothing yet, with `visible` on the data.",
  props: EmptyPropsSchema,
  children: "any",
  example: {
    root: "e",
    nodes: {
      e: { type: "Empty", props: { title: "No Workers yet", description: "Deploy your first Worker in under a minute.", icon: "rocket", commandLine: "npm create cloudflare@latest" } },
    },
  },
};

export const MeterPropsSchema = z.object({
  label: z.string(),
  value: z.unknown().optional(),
  max: z.unknown().optional().describe("Defaults to 100. Bind it for usage against a limit."),
  min: z.number().default(0),
  /** Text shown instead of the percentage, e.g. "750 / 1,000"; or set `format` to show value / max. */
  valueLabel: z.unknown().optional(),
  format: FormatSchema.optional().describe("Show \"value / max\" with this format instead of a percentage."),
  showValue: z.boolean().default(true),
});
export type MeterProps = z.infer<typeof MeterPropsSchema>;
export const meterSpec: CatalogSpec = {
  type: "Meter",
  description: "A progress or usage bar with a label, e.g. requests used against a plan limit, or completion.",
  props: MeterPropsSchema,
  example: {
    root: "m",
    nodes: { m: { type: "Meter", props: { label: "Requests this month", value: { path: "/used" }, max: { path: "/limit" }, format: "compact" } } },
    data: { used: 7_250_000, limit: 10_000_000 },
  },
};

export const CodePropsSchema = z.object({
  /** The code; bound objects are shown as formatted JSON. */
  code: z.unknown().optional(),
  lang: z.enum(["ts", "tsx", "jsonc", "bash", "css"]).optional(),
  /** A multi-line block with a copy button; false for inline code. */
  block: z.boolean().default(true),
});
export type CodeProps = z.infer<typeof CodePropsSchema>;
export const codeSpec: CatalogSpec = {
  type: "Code",
  description: "Code or a command, inline or as a block with a copy button. Bind `code` to show a record as JSON.",
  props: CodePropsSchema,
  example: { root: "c", nodes: { c: { type: "Code", props: { lang: "bash", code: "npx wrangler deploy --env production" } } } },
};

export const ClipboardTextPropsSchema = z.object({
  text: z.unknown().optional(),
  /** Copy this instead of the shown text. */
  copyValue: z.unknown().optional(),
  /** Hide the value until revealed (tokens, keys). */
  masked: z.boolean().default(false),
  size: z.enum(["sm", "base", "lg"]).default("base"),
});
export type ClipboardTextProps = z.infer<typeof ClipboardTextPropsSchema>;
export const clipboardTextSpec: CatalogSpec = {
  type: "ClipboardText",
  description: "A value in a field with a copy button, e.g. an account ID, endpoint or token (with `masked`).",
  props: ClipboardTextPropsSchema,
  example: { root: "c", nodes: { c: { type: "ClipboardText", props: { text: { path: "/accountId" } } } }, data: { accountId: "448b660e519f2aa8f8fbcb5cb6ff98af" } },
};

export const InlineCopyTextPropsSchema = z.object({
  text: z.unknown().optional(),
  variant: z.enum(["mono", "mono-secondary"]).default("mono"),
});
export type InlineCopyTextProps = z.infer<typeof InlineCopyTextPropsSchema>;
export const inlineCopyTextSpec: CatalogSpec = {
  type: "InlineCopyText",
  description: "Text that copies itself when clicked, for IDs or hostnames inside a row or sentence.",
  props: InlineCopyTextPropsSchema,
  example: { root: "c", nodes: { c: { type: "InlineCopyText", props: { text: "api-gateway.acme.workers.dev" } } } },
};

export const LinkPropsSchema = z.object({
  text: z.unknown().optional(),
  /** https:// or mailto: (opens in a new tab). Omit and set the node's `action` for in-app links. */
  href: z.unknown().optional(),
  variant: z.enum(["inline", "plain", "current"]).default("inline"),
});
export type LinkProps = z.infer<typeof LinkPropsSchema>;
export const linkSpec: CatalogSpec = {
  type: "Link",
  description: "A text link. External with `href` (https, mailto); in-app with an `action` (e.g. `navigate`, `intent`).",
  props: LinkPropsSchema,
  action: "fired on click when there's no `href`.",
  example: { root: "l", nodes: { l: { type: "Link", props: { text: "Workers documentation", href: "https://developers.cloudflare.com/workers/" } } } },
};

export const BreadcrumbsPropsSchema = z.object({ size: z.enum(["sm", "base"]).default("base") });
export type BreadcrumbsProps = z.infer<typeof BreadcrumbsPropsSchema>;
export const breadcrumbsSpec: CatalogSpec = {
  type: "Breadcrumbs",
  description: "Where the page sits, e.g. Workers › api-gateway › Settings. Children are Crumb nodes; the last is the current page.",
  props: BreadcrumbsPropsSchema,
  children: { only: "Crumb" },
  example: {
    root: "b",
    nodes: {
      b: { type: "Breadcrumbs", props: {}, children: ["c1", "c2", "c3"] },
      c1: { type: "Crumb", props: { label: "Workers", icon: "cloud" }, action: { name: "refresh" } },
      c2: { type: "Crumb", props: { label: "api-gateway" }, action: { name: "refresh" } },
      c3: { type: "Crumb", props: { label: "Settings" } },
    },
  },
};

export const CrumbPropsSchema = z.object({ label: z.unknown(), icon: IconSchema.optional(), href: z.string().optional() });
export type CrumbProps = z.infer<typeof CrumbPropsSchema>;
export const crumbSpec: CatalogSpec = {
  type: "Crumb",
  description: "One step in Breadcrumbs. Give it an `action` (e.g. `navigate`) or `href`; the last Crumb is the current page and needs neither.",
  props: CrumbPropsSchema,
  parent: "Breadcrumbs",
  action: "fired on click.",
};

export const LoaderPropsSchema = z.object({ size: z.enum(["sm", "base", "lg"]).default("base") });
export type LoaderProps = z.infer<typeof LoaderPropsSchema>;
export const loaderSpec: CatalogSpec = {
  type: "Loader",
  description: "A spinner. Components already show their own loading states; use this only for custom layouts.",
  props: LoaderPropsSchema,
  example: { root: "l", nodes: { l: { type: "Loader", props: {} } } },
};

export const SkeletonLinePropsSchema = z.object({ lines: z.number().int().min(1).max(12).default(3) });
export type SkeletonLineProps = z.infer<typeof SkeletonLinePropsSchema>;
export const skeletonLineSpec: CatalogSpec = {
  type: "SkeletonLine",
  description: "Placeholder lines while content loads, for custom layouts (pair with `visible`).",
  props: SkeletonLinePropsSchema,
  example: { root: "s", nodes: { s: { type: "SkeletonLine", props: { lines: 3 } } } },
};

export const LabelPropsSchema = z.object({
  text: z.unknown(),
  tooltip: z.string().optional().describe("Explanation behind an info icon."),
  optional: z.boolean().default(false),
});
export type LabelProps = z.infer<typeof LabelPropsSchema>;
export const labelSpec: CatalogSpec = {
  type: "Label",
  description: "A small form-style label, optionally with an info tooltip. Inputs have their own `label`; use this for custom groups.",
  props: LabelPropsSchema,
  example: { root: "l", nodes: { l: { type: "Label", props: { text: "Compatibility date", tooltip: "Which runtime behaviour your Worker gets." } } } },
};

export const TooltipPropsSchema = z.object({
  content: z.unknown(),
  side: z.enum(["top", "bottom", "left", "right"]).default("top"),
});
export type TooltipProps = z.infer<typeof TooltipPropsSchema>;
export const tooltipSpec: CatalogSpec = {
  type: "Tooltip",
  description: "Shows `content` on hover or focus of its one child (e.g. a Badge or Icon that needs explaining).",
  props: TooltipPropsSchema,
  children: "any",
  example: {
    root: "t",
    nodes: {
      t: { type: "Tooltip", props: { content: "Smart Placement moves this Worker near its database" }, children: ["b"] },
      b: { type: "Badge", props: { text: "Smart Placement", variant: "info" } },
    },
  },
};

export const CloudflareLogoPropsSchema = z.object({
  variant: z.enum(["full", "glyph"]).default("full"),
  height: z.number().min(8).max(96).default(24),
});
export type CloudflareLogoProps = z.infer<typeof CloudflareLogoPropsSchema>;
export const cloudflareLogoSpec: CatalogSpec = {
  type: "CloudflareLogo",
  description: "The Cloudflare logo (full or glyph). Only for Cloudflare-branded pages.",
  props: CloudflareLogoPropsSchema,
  example: { root: "l", nodes: { l: { type: "CloudflareLogo", props: { height: 28 } } } },
};

export const IconPropsSchema = z.object({
  name: IconSchema,
  size: z.number().min(12).max(64).default(20),
  tone: z.enum(["default", "subtle", "brand", "success", "warning", "danger"]).default("default"),
});
export type IconProps = z.infer<typeof IconPropsSchema>;
export const iconSpec: CatalogSpec = {
  type: "Icon",
  description: "A Phosphor icon by name, coloured by `tone`. Use sparingly next to titles, stats or statuses.",
  props: IconPropsSchema,
  example: {
    root: "r",
    nodes: {
      r: { type: "Stack", props: { direction: "row", gap: "sm" }, children: ["i1", "i2", "i3"] },
      i1: { type: "Icon", props: { name: "check-circle", tone: "success" } },
      i2: { type: "Icon", props: { name: "warning", tone: "warning" } },
      i3: { type: "Icon", props: { name: "x-circle", tone: "danger" } },
    },
  },
};

export const displaySpecs: CatalogSpec[] = [
  bannerSpec, emptySpec, meterSpec, codeSpec, clipboardTextSpec, inlineCopyTextSpec, linkSpec, breadcrumbsSpec, crumbSpec,
  loaderSpec, skeletonLineSpec, labelSpec, tooltipSpec, cloudflareLogoSpec, iconSpec,
];
