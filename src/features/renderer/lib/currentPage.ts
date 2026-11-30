import type { Action } from "../../../../shared/spec";
import type { CurrentPage } from "../context";

/**
 * True if `action` goes to the page being shown: a `navigate` to it, or an intent that opens it
 * (the page records the intent it was built for, ADR 0011). Links use it to mark themselves current.
 */
export function leadsTo(action: Action | undefined, current: CurrentPage | null): boolean {
  if (!action || !current) return false;
  const params = action.params ?? {};
  if (action.name === "navigate") return params.page === current.id;
  if (action.name === "intent") return params.open === "page" && current.intentId !== undefined && params.id === current.intentId;
  return false;
}
