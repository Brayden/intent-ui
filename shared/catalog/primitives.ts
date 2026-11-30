import { z } from "zod";
import { VALUE_FORMATS } from "./formats";
import { IconSchema } from "./kumo/common";
import type { CatalogSpec } from "./types";

/* Kumo primitives exposed with data-friendly props. */

export const TextPropsSchema = z.object({
  text: z.unknown().optional(),
  /** How to display `text`, e.g. "count" for the length of a list ("3"). */
  format: z.enum(VALUE_FORMATS).default("text"),
  /** Static text around the value, e.g. suffix " selected" → "3 selected". */
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  variant: z.enum(["heading1", "heading2", "heading3", "body", "secondary", "success", "error", "mono", "mono-secondary"]).default("body"),
  size: z.enum(["xs", "sm", "base", "lg"]).default("base"),
  /** Medium weight, for emphasis in body text. */
  bold: z.boolean().default(false),
});
export type TextProps = z.infer<typeof TextPropsSchema>;

const BADGE_VARIANTS = ["neutral", "success", "warning", "error", "info", "outline", "primary", "secondary", "beta", "red", "orange", "green", "teal", "blue", "purple"] as const;

export const BadgePropsSchema = z.object({
  text: z.unknown().optional(),
  variant: z.enum(BADGE_VARIANTS).default("neutral"),
  /** Variant per text value, e.g. { "Healthy": "success", "Failing": "error" }; others use `variant`. */
  variantMap: z.record(z.string(), z.enum(BADGE_VARIANTS)).optional(),
  /** `dot`: a coloured dot before the text, for statuses in dense lists. */
  appearance: z.enum(["filled", "dot"]).default("filled"),
  icon: IconSchema.optional(),
});
export type BadgeProps = z.infer<typeof BadgePropsSchema>;

export const ButtonPropsSchema = z.object({
  label: z.string(),
  variant: z.enum(["primary", "secondary", "ghost", "outline", "destructive", "secondary-destructive"]).default("secondary"),
  size: z.enum(["xs", "sm", "base", "lg"]).default("base"),
  icon: IconSchema.optional(),
  /** Show only the icon (`label` becomes its accessible name and tooltip). Needs `icon`. */
  iconOnly: z.boolean().default(false),
  /** https:// link instead of an action (opens in a new tab). */
  href: z.string().regex(/^(https:|mailto:)/).optional(),
});
export type ButtonProps = z.infer<typeof ButtonPropsSchema>;

export const textSpec: CatalogSpec = {
  type: "Text",
  description:
    "Themed text. Bind `text` with a path for data, with an optional `format` (e.g. `count` for a list's length) and `prefix`/`suffix`. `variant`: heading1–3 for titles, body, secondary (muted), success, error, mono, mono-secondary.",
  props: TextPropsSchema,
};

export const badgeSpec: CatalogSpec = {
  type: "Badge",
  description: "Small status label. Semantic `variant`s (success, warning, error, info, neutral) for statuses; colours (blue, green, orange, purple, teal, red) for categories; `beta` for experimental. For a bound status, `variantMap` picks the variant from the value (e.g. { \"Healthy\": \"success\", \"Failing\": \"error\" }). `appearance: dot` for dense lists.",
  props: BadgePropsSchema,
};

export const buttonSpec: CatalogSpec = {
  type: "Button",
  description:
    "A button that fires the node's `action` (e.g. `refresh`, `close`, `intent`), or opens `href`. One `primary` per area; `destructive` for irreversible actions; `ghost` in toolbars and rows. Add an `icon`; `iconOnly` for compact toolbars.",
  action: "fired on click.",
  props: ButtonPropsSchema,
};
