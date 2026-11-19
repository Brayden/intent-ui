import { hasRouteParams } from "../../../shared/route";

const PLACEHOLDER = /^:([A-Za-z_][A-Za-z0-9_]*)$/;

/** The ":name" params in a route pattern, in order. */
export const routeParamNames = (pattern: string): string[] => pattern.split("/").flatMap((segment) => PLACEHOLDER.exec(segment)?.[1] ?? []);

/** "accountId" → "account", "zoneName" → "zone name". */
const noun = (name: string): string =>
  name
    .replace(/Id$/, "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase();

/** "This page for any account": the route scope's wording for a pattern with params. */
export const routeScopeLabel = (pattern: string): string => `This page for any ${routeParamNames(pattern).map(noun).join(" or ")}`;

/** Where a customization applies, for the settings list. */
export function scopeSummary(page: string | undefined): string {
  if (page === undefined) return "Every page it appears on";
  return hasRouteParams(page) ? routeScopeLabel(page) : "This page only";
}

const LANDMARKS = "nav, aside, [role='navigation'], [role='banner'], [role='complementary']";
const CONTENT = "main, article, section, [role='main']";

/**
 * Whether an element sits in persistent page chrome (navigation, an aside, a page-level header or
 * footer, anything fixed or sticky): UI users expect on every page, so changes to it default to
 * following the element rather than the URL. A hint for the model and the default, never a rule.
 */
export function isPersistentChrome(element: Element): boolean {
  if (element.closest(LANDMARKS)) return true;
  const bar = element.closest("header, footer");
  if (bar && !bar.closest(CONTENT)) return true;
  for (let el: Element | null = element; el; el = el.parentElement) {
    const { position } = getComputedStyle(el);
    if (position === "fixed" || position === "sticky") return true;
  }
  return false;
}
