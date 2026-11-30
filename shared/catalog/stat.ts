import { z } from "zod";
import { VALUE_FORMATS } from "./formats";
import { IconSchema } from "./kumo/common";
import type { CatalogSpec } from "./types";

export const StatPropsSchema = z.object({
  label: z.string(),
  /** Usually bound with a path. Null renders as unknown, never zero. */
  value: z.unknown().optional(),
  format: z.enum(VALUE_FORMATS).default("number"),
  /** Plain-language definition shown under the value. */
  hint: z.string().optional(),
  requires: z.array(z.string()).default([]),
  /** Change since the previous period, shown as a trend, e.g. 0.12 (with `changeFormat: percent`) → ↑ 12%. */
  change: z.unknown().optional(),
  changeFormat: z.enum(VALUE_FORMATS).default("percent"),
  /** Which direction is good: up (revenue) or down (errors, latency). Colours the trend. */
  goodWhen: z.enum(["up", "down"]).default("up"),
  icon: IconSchema.optional(),
});
export type StatProps = z.infer<typeof StatPropsSchema>;

export const statSpec: CatalogSpec = {
  type: "Stat",
  description: "A labelled headline number in a card. Bind `value` with a path; add a `hint` explaining exactly what it counts, and a `change` (trend vs. the previous period, coloured by `goodWhen`) when the data has one. Put several in a Grid.",
  props: StatPropsSchema,
};
