import { z } from "zod";
import { VALUE_FORMATS } from "../formats";

/*
 * Building blocks shared by the Kumo catalog types: two-way binds, option lists, icons, colours.
 * Every input writes through a `set` action, so it works the same in blocks, overlays and hosts.
 */

/** Where an input's value lives: UI state (/ui/..., saved with the page) or the URL (/route/<param>). */
export const BindSchema = z
  .string()
  .regex(/^\/(ui|route)\//, "bind must be a /ui/... or /route/... path")
  .describe("Where the value lives: \"/ui/...\" (saved UI state) or \"/route/<param>\" (the page URL; sources read it as $route.<param>, so data reloads).");

/** A UI-state-only bind (lists, flags). */
export const UiBindSchema = z.string().regex(/^\/ui\//, "bind must be a /ui/... path");

/**
 * Choices for Select, Combobox, Radio and the like: written inline, or bound to a list in the
 * view model. Items are `{ label, value }`, plain strings, or records read with
 * `labelField` / `valueField`.
 */
export const OptionsProps = {
  options: z
    .unknown()
    .optional()
    .describe("Inline [{ \"label\", \"value\" }] (or strings), or bound with a path to a list in the view model."),
  labelField: z.string().optional().describe("For bound records: the field shown as the label."),
  valueField: z.string().optional().describe("For bound records: the field used as the value."),
};

/** The Phosphor icons generated UI may use, by name. Rendered by `src/features/renderer/kumo/icons.tsx`. */
export const ICON_NAMES = [
  "activity", "arrow-right", "arrow-up-right", "arrows-clockwise", "bell", "bug", "calendar", "chart-bar",
  "chart-line", "chart-pie", "chat", "check", "check-circle", "clock", "cloud", "code", "copy", "cpu",
  "credit-card", "currency-dollar", "database", "download", "envelope", "eye", "file", "file-text", "flag",
  "folder", "gear", "git-branch", "git-pull-request", "globe", "hard-drives", "heart", "house", "info",
  "key", "lightning", "link", "list", "lock", "magnifying-glass", "map-pin", "minus", "network", "package",
  "pencil", "play", "plus", "pulse", "rocket", "shield-check", "sparkle", "star", "tag", "terminal",
  "trash", "trend-down", "trend-up", "upload", "user", "users", "warning", "warning-circle", "x", "x-circle",
] as const;
export type IconName = (typeof ICON_NAMES)[number];
export const IconSchema = z.enum(ICON_NAMES);

/** Chart and accent colours: Kumo's semantic chart colours, or a categorical slot. */
export const CHART_COLORS = ["auto", "blue", "violet", "green", "orange", "pink", "teal", "neutral", "attention", "warning", "success"] as const;
export const ChartColorSchema = z.enum(CHART_COLORS);

export const FormatSchema = z.enum(VALUE_FORMATS);

/** Inputs share a label, helper text and size. */
export const FieldProps = {
  label: z.string().optional(),
  description: z.string().optional().describe("Helper text under the control."),
  size: z.enum(["xs", "sm", "base", "lg"]).default("base"),
};
