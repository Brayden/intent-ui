import { describe, expect, test } from "bun:test";
import { componentOf, relocate } from "../src/fingerprint";

/** Just enough of an Element for fingerprinting. */
const el = (id: string, tag: string, text: string) =>
  ({ tagName: tag.toUpperCase(), innerText: text, textContent: text, getAttribute: (name: string) => (name === "data-iui-id" ? id : null) }) as unknown as Element;

describe("relocate", () => {
  const print = { tag: "section", text: "Getting started" };

  test("finds the one element in the same component with the same tag and text", () => {
    const moved = el("abc1234.5", "section", "Getting  started");
    const found = relocate("abc1234.3", print, [el("abc1234.4", "div", "Getting started"), moved, el("zzz9999.3", "section", "Getting started")]);
    expect(found).toBe(moved);
  });

  test("falls back to the only element of the same tag (text varies with data)", () => {
    const only = el("abc1234.6", "section", "Getting started, user 2");
    expect(relocate("abc1234.3", print, [el("abc1234.4", "p", "New"), only])).toBe(only);
  });

  test("refuses to guess between several matches, or across components", () => {
    expect(relocate("abc1234.3", print, [el("abc1234.4", "section", "Getting started"), el("abc1234.5", "section", "Getting started")])).toBeNull();
    expect(relocate("abc1234.3", print, [el("abc1234.4", "section", "A"), el("abc1234.5", "section", "B")])).toBeNull();
    expect(relocate("abc1234.3", print, [el("other12.3", "section", "Getting started")])).toBeNull();
  });

  test("component part of an id", () => {
    expect(componentOf("abc1234.12")).toBe("abc1234");
    expect(componentOf("noindex")).toBe("");
  });
});
