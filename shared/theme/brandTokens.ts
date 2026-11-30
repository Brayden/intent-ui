import { z } from "zod";

/*
 * Brand tokens (ADR 0023): a host maps Kumo's design tokens to CSS variables it already defines,
 * e.g. `--color-kumo-brand` → `--acme-purple`. Intent UI's own elements (`[data-intent-ui-root]`) then
 * read the host's values, light and dark, per customer, whatever the host's CSS says. Only names
 * are stored, never colors, so the host's CSS stays the source of truth.
 */

/** Kumo 2.x's themeable tokens (theme-kumo.css). A test keeps this in step with the installed Kumo. */
export const KUMO_TOKENS = [
  // Surfaces and lines (bg-, border-, ring-…)
  "--color-kumo-canvas", "--color-kumo-base", "--color-kumo-elevated", "--color-kumo-recessed", "--color-kumo-control",
  "--color-kumo-tint", "--color-kumo-contrast", "--color-kumo-overlay", "--color-kumo-fill", "--color-kumo-fill-hover",
  "--color-kumo-interact", "--color-kumo-hairline", "--color-kumo-line", "--color-kumo-focus",
  // Accents and status
  "--color-kumo-brand", "--color-kumo-brand-hover", "--color-kumo-info", "--color-kumo-info-tint", "--color-kumo-success",
  "--color-kumo-success-tint", "--color-kumo-warning", "--color-kumo-warning-tint", "--color-kumo-danger", "--color-kumo-danger-tint",
  "--color-kumo-banner-info", "--color-kumo-banner-warning",
  // Badges
  "--color-kumo-badge-blue", "--color-kumo-badge-green", "--color-kumo-badge-inverted", "--color-kumo-badge-neutral",
  "--color-kumo-badge-orange", "--color-kumo-badge-purple", "--color-kumo-badge-red", "--color-kumo-badge-teal",
  // Shadows and arrows
  "--color-kumo-shadow-drop", "--color-kumo-shadow-edge", "--color-kumo-arrow-edge", "--color-kumo-arrow-stroke",
  // Text (text-kumo-…)
  "--text-color-kumo-default", "--text-color-kumo-strong", "--text-color-kumo-subtle", "--text-color-kumo-inactive",
  "--text-color-kumo-placeholder", "--text-color-kumo-inverse", "--text-color-kumo-brand", "--text-color-kumo-link",
  "--text-color-kumo-info", "--text-color-kumo-success", "--text-color-kumo-warning", "--text-color-kumo-danger",
  "--text-color-kumo-badge-inverted", "--text-color-kumo-badge-neutral-subtle", "--text-color-kumo-badge-orange-subtle",
  "--text-color-kumo-badge-teal-subtle",
] as const;
export type KumoToken = (typeof KUMO_TOKENS)[number];

const TOKENS = new Set<string>(KUMO_TOKENS);
/** A CSS custom property name the host defines, e.g. `--acme-purple`. */
const VARIABLE = /^--[A-Za-z_][\w-]{0,80}$/;
export const MAX_BRAND_TOKENS = 64;

export const BrandTokensSchema = z
  .record(z.string(), z.string())
  .superRefine((map, ctx) => {
    const entries = Object.entries(map);
    if (entries.length > MAX_BRAND_TOKENS) ctx.addIssue({ code: "custom", message: `At most ${MAX_BRAND_TOKENS} brand tokens` });
    for (const [token, variable] of entries) {
      if (!TOKENS.has(token)) ctx.addIssue({ code: "custom", message: `"${token}" isn't a Kumo token` });
      if (!VARIABLE.test(variable)) ctx.addIssue({ code: "custom", message: `"${variable}" isn't a CSS variable name (like --acme-purple)` });
    }
  });
export type BrandTokens = Partial<Record<KumoToken, string>>;

/** Why a mapping can't be used, or null. */
export function brandTokensIssue(map: unknown): string | null {
  const parsed = BrandTokensSchema.safeParse(map);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? "Invalid brand tokens");
}

/** The CSS that applies a mapping to Intent UI's elements (only validated names reach it). */
export function brandTokensCss(map: BrandTokens): string {
  const declarations = Object.entries(map)
    .filter(([token, variable]) => TOKENS.has(token) && typeof variable === "string" && VARIABLE.test(variable))
    .map(([token, variable]) => `${token}:var(${variable});`)
    .join("");
  return declarations ? `[data-intent-ui-root]{${declarations}}` : "";
}
