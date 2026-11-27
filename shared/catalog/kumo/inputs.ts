import { z } from "zod";
import type { CatalogSpec } from "../types";
import { BindSchema, FieldProps, OptionsProps, UiBindSchema } from "./common";

/*
 * Kumo inputs, bound two-way to `bind`: /ui/... (saved UI state) or /route/<param> (the URL, so
 * sources reading $route.<param> reload). Each fires the node's action after its value changes.
 */

const changed = "fired after the value changes (after it's saved to `bind`).";
const bindHelp = "Bind to /route/<param> when the choice should change what data loads (filters, time ranges); to /ui/... for local choices.";

export const SelectPropsSchema = z.object({
  ...FieldProps,
  bind: BindSchema,
  ...OptionsProps,
  placeholder: z.string().optional(),
});
export type SelectProps = z.infer<typeof SelectPropsSchema>;
export const selectSpec: CatalogSpec = {
  type: "Select",
  description: `A dropdown to pick one option. ${bindHelp}`,
  props: SelectPropsSchema,
  action: changed,
  example: {
    root: "s",
    nodes: { s: { type: "Select", props: { label: "Time range", bind: "/ui/range", options: [{ label: "Last 24 hours", value: "24h" }, { label: "Last 7 days", value: "7d" }, { label: "Last 30 days", value: "30d" }] } } },
    ui: { range: "7d" },
  },
};

export const ComboboxPropsSchema = z.object({
  ...FieldProps,
  bind: BindSchema,
  ...OptionsProps,
  placeholder: z.string().optional(),
  /** Pick several; the bound value is then a list (bind must be /ui/...). */
  multiple: z.boolean().default(false),
});
export type ComboboxProps = z.infer<typeof ComboboxPropsSchema>;
export const comboboxSpec: CatalogSpec = {
  type: "Combobox",
  description: "A searchable dropdown for long option lists, single or `multiple` (chips). Options are often bound to data, e.g. every Worker's name.",
  props: ComboboxPropsSchema,
  action: changed,
  example: {
    root: "c",
    nodes: { c: { type: "Combobox", props: { label: "Workers", bind: "/ui/workers", multiple: true, options: { path: "/workers" }, labelField: "name", valueField: "name" } } },
    data: { workers: [{ name: "api-gateway" }, { name: "image-resizer" }, { name: "cron-cleanup" }, { name: "auth" }] },
    ui: { workers: ["api-gateway"] },
  },
};

export const AutocompletePropsSchema = z.object({
  ...FieldProps,
  bind: BindSchema,
  ...OptionsProps,
  placeholder: z.string().optional(),
});
export type AutocompleteProps = z.infer<typeof AutocompletePropsSchema>;
export const autocompleteSpec: CatalogSpec = {
  type: "Autocomplete",
  description: "Free text with suggestions from `options` (any text is allowed, unlike Combobox). Good for search boxes over known values.",
  props: AutocompletePropsSchema,
  action: changed,
  example: {
    root: "a",
    nodes: { a: { type: "Autocomplete", props: { label: "Hostname", bind: "/ui/host", placeholder: "example.com", options: ["acme.com", "api.acme.com", "docs.acme.com"] } } },
  },
};

export const RadioGroupPropsSchema = z.object({
  legend: z.string(),
  bind: BindSchema,
  ...OptionsProps,
  orientation: z.enum(["vertical", "horizontal"]).default("vertical"),
  /** `card` for rich choices (plans, regions), `segmented` for a compact switch. */
  appearance: z.enum(["default", "card", "segmented"]).default("default"),
  description: z.string().optional(),
});
export type RadioGroupProps = z.infer<typeof RadioGroupPropsSchema>;
export const radioGroupSpec: CatalogSpec = {
  type: "RadioGroup",
  description: "Pick one of a few visible options (2–5). `card` appearance for choices that need a second line (options may have `description`), `segmented` for a compact switch.",
  props: RadioGroupPropsSchema,
  action: changed,
  example: {
    root: "r",
    nodes: {
      r: {
        type: "RadioGroup",
        props: {
          legend: "Plan",
          bind: "/ui/plan",
          appearance: "card",
          options: [
            { label: "Free", value: "free", description: "100,000 requests a day" },
            { label: "Paid", value: "paid", description: "10 million requests a month included" },
          ],
        },
      },
    },
    ui: { plan: "paid" },
  },
};

export const SwitchPropsSchema = z.object({
  label: z.string(),
  bind: UiBindSchema.or(z.string().regex(/^\/route\//)),
  description: z.string().optional(),
  /** On when the bound value is NOT set (e.g. "Show archived" bound to a "hideArchived" flag). */
  invert: z.boolean().default(false),
  size: z.enum(["sm", "base", "lg"]).default("base"),
});
export type SwitchProps = z.infer<typeof SwitchPropsSchema>;
export const switchSpec: CatalogSpec = {
  type: "Switch",
  description: "An on/off setting bound to `bind`. Prefer it to a Checkbox for settings that take effect at once; pair with `visible` on other nodes.",
  props: SwitchPropsSchema,
  action: changed,
  example: { root: "s", nodes: { s: { type: "Switch", props: { label: "Show only failing Workers", bind: "/ui/failing" } } } },
};

export const SliderPropsSchema = z.object({
  label: z.string(),
  bind: BindSchema,
  min: z.number().default(0),
  max: z.number().default(100),
  step: z.number().positive().default(1),
  /** Two thumbs; the bound value is [low, high]. */
  range: z.boolean().default(false),
});
export type SliderProps = z.infer<typeof SliderPropsSchema>;
export const sliderSpec: CatalogSpec = {
  type: "Slider",
  description: "Pick a number (or a [low, high] `range`) by dragging, e.g. a threshold or a sample rate.",
  props: SliderPropsSchema,
  action: changed,
  example: { root: "s", nodes: { s: { type: "Slider", props: { label: "Sampling rate (%)", bind: "/ui/rate" } } }, ui: { rate: 25 } },
};

export const DatePickerPropsSchema = z.object({
  label: z.string().optional(),
  bind: BindSchema,
  placeholder: z.string().default("Pick a date"),
});
export type DatePickerProps = z.infer<typeof DatePickerPropsSchema>;
export const datePickerSpec: CatalogSpec = {
  type: "DatePicker",
  description: "Pick one date from a calendar popover. The bound value is an ISO date (\"2026-11-15\").",
  props: DatePickerPropsSchema,
  action: changed,
  example: { root: "d", nodes: { d: { type: "DatePicker", props: { label: "Report date", bind: "/ui/date" } } }, ui: { date: "2026-11-15" } },
};

export const DateRangePickerPropsSchema = z.object({
  label: z.string().optional(),
  /** Start and end dates, as ISO dates. */
  bindStart: BindSchema,
  bindEnd: BindSchema,
  variant: z.enum(["default", "subtle"]).default("default"),
});
export type DateRangePickerProps = z.infer<typeof DateRangePickerPropsSchema>;
export const dateRangePickerSpec: CatalogSpec = {
  type: "DateRangePicker",
  description: "Pick a start and end date from a two-month calendar popover, e.g. a report period. Bind both to /route/ params when sources should use them.",
  props: DateRangePickerPropsSchema,
  action: changed,
  example: { root: "d", nodes: { d: { type: "DateRangePicker", props: { label: "Period", bindStart: "/ui/from", bindEnd: "/ui/to" } } }, ui: { from: "2026-11-01", to: "2026-11-15" } },
};

export const TagInputPropsSchema = z.object({
  ...FieldProps,
  /** A list of strings in UI state. */
  bind: UiBindSchema,
  placeholder: z.string().optional(),
});
export type TagInputProps = z.infer<typeof TagInputPropsSchema>;
export const tagInputSpec: CatalogSpec = {
  type: "TagInput",
  description: "Enter several values as tags (labels, emails, hostnames). The bound value is a list of strings.",
  props: TagInputPropsSchema,
  action: changed,
  example: { root: "t", nodes: { t: { type: "TagInput", props: { label: "Labels", bind: "/ui/labels", placeholder: "Add a label" } } }, ui: { labels: ["production", "edge"] } },
};

export const TextAreaPropsSchema = z.object({
  ...FieldProps,
  bind: BindSchema,
  placeholder: z.string().optional(),
  rows: z.number().int().min(2).max(20).default(4),
});
export type TextAreaProps = z.infer<typeof TextAreaPropsSchema>;
export const textAreaSpec: CatalogSpec = {
  type: "TextArea",
  description: "Multi-line text bound to `bind`, e.g. a note or a description. Saved as you type to /ui/..., or on blur to /route/....",
  props: TextAreaPropsSchema,
  action: "fired when the field loses focus after a change.",
  example: { root: "t", nodes: { t: { type: "TextArea", props: { label: "Release notes", bind: "/ui/notes", placeholder: "What changed?" } } } },
};

export const SensitiveInputPropsSchema = z.object({
  ...FieldProps,
  bind: UiBindSchema,
  placeholder: z.string().optional(),
});
export type SensitiveInputProps = z.infer<typeof SensitiveInputPropsSchema>;
export const sensitiveInputSpec: CatalogSpec = {
  type: "SensitiveInput",
  description: "A masked text field with a show/hide toggle, for secrets typed by the user (never put real secrets in the spec).",
  props: SensitiveInputPropsSchema,
  action: "fired when Enter is pressed.",
  example: { root: "s", nodes: { s: { type: "SensitiveInput", props: { label: "API token", bind: "/ui/token" } } } },
};

export const PaginationPropsSchema = z.object({
  /** The current page (1-based). Bind to /route/page when sources fetch one page at a time. */
  bind: BindSchema,
  perPage: z.number().int().positive().default(20),
  totalCount: z.unknown().optional().describe("Total items, often bound; omit when unknown (then `hasMore`)."),
  hasMore: z.unknown().optional(),
  controls: z.enum(["full", "simple"]).default("full"),
});
export type PaginationProps = z.infer<typeof PaginationPropsSchema>;
export const paginationSpec: CatalogSpec = {
  type: "Pagination",
  description: "Page controls under a long list. Bind to /route/page and have the source read $route.page; or to /ui/page and slice rows in the view.",
  props: PaginationPropsSchema,
  action: changed,
  example: { root: "p", nodes: { p: { type: "Pagination", props: { bind: "/ui/page", perPage: 20, totalCount: 184 } } }, ui: { page: 2 } },
};

export const inputSpecs: CatalogSpec[] = [
  selectSpec, comboboxSpec, autocompleteSpec, radioGroupSpec, switchSpec, sliderSpec, datePickerSpec, dateRangePickerSpec,
  tagInputSpec, textAreaSpec, sensitiveInputSpec, paginationSpec,
];
