import type { HostFingerprint } from "../../../shared/api";
import { ID_ATTRIBUTE } from "./attributes";

/*
 * Re-finding a customization's target after a host release. Element ids come from source
 * positions, so editing a component can shift them: an id may then point at a different element,
 * or at nothing. A patch keeps a fingerprint of its target (tag and leading text). An element
 * found by id is used only if its tag still matches. Otherwise the target is looked for among
 * the same component's elements: the one with the same tag and text, else the only one with the
 * same tag (text often varies with data). Anything less certain is reported as orphaned.
 */

const TEXT_LENGTH = 80;
const clean = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** What identifies `element` beyond its id. */
export function fingerprintOf(element: Element): HostFingerprint {
  return { tag: element.tagName.toLowerCase(), text: clean((element as HTMLElement).innerText ?? element.textContent).slice(0, TEXT_LENGTH) };
}

/** Ids are "<component>.<n>" (see the build plugin): the component part. */
export const componentOf = (id: string) => id.slice(0, Math.max(0, id.lastIndexOf(".")));

/** True if `element` can still be the target the fingerprint was taken from (text varies with data). */
export const stillMatches = (element: Element, fingerprint: HostFingerprint) => element.tagName.toLowerCase() === fingerprint.tag;

/**
 * The element a fingerprint now points at, among `candidates` (e.g. the page's tagged elements
 * outside generated UI) of the same component: the one with the same tag and text, else the only
 * one with the same tag. Null when that's not unique.
 */
export function relocate(id: string, fingerprint: HostFingerprint, candidates: Iterable<Element>): Element | null {
  const component = componentOf(id);
  if (!component) return null;
  const sameTag = [...candidates].filter((element) => componentOf(element.getAttribute(ID_ATTRIBUTE) ?? "") === component && stillMatches(element, fingerprint));
  const sameText = sameTag.filter((element) => fingerprintOf(element).text === fingerprint.text);
  if (sameText.length === 1) return sameText[0]!; // length checked
  return sameTag.length === 1 ? sameTag[0]! : null; // length checked
}
