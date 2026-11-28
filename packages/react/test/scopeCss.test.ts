import { describe, expect, test } from "bun:test";
import { scopeCss, scopeResetSelector, scopeSelector } from "../scripts/scopeCss";

describe("scoping the SDK's stylesheet to Intent UI", () => {
  test("utilities only match inside Intent UI, with their own specificity", () => {
    expect(scopeSelector(".px-3")).toBe(".px-3:where([data-intent-ui-root] *)");
    expect(scopeSelector('[data-mode="dark"] .skeleton')).toBe('[data-mode="dark"] .skeleton:where([data-intent-ui-root] *)');
    expect(scopeSelector(".placeholder\\:text-x::placeholder")).toBe(".placeholder\\:text-x:where([data-intent-ui-root] *)::placeholder");
    expect(scopeSelector(".\\[\\&\\>\\*\\]\\:border-l>*")).toBe(".\\[\\&\\>\\*\\]\\:border-l>*:where([data-intent-ui-root] *)");
  });

  test("the reset has no specificity and only applies inside Intent UI", () => {
    expect(scopeResetSelector("button")).toBe(":where([data-intent-ui-root] button)");
    expect(scopeResetSelector("::file-selector-button")).toBe(":where([data-intent-ui-root] *)::file-selector-button");
    expect(scopeResetSelector("input::placeholder")).toBe(":where([data-intent-ui-root] input)::placeholder");
  });

  test("tokens and color scheme stay global; html/body resets are dropped; keyframes and nesting untouched", () => {
    const out = scopeCss(`
      :root { --color-kumo-brand: #f6821f; }
      [data-mode="dark"] { color-scheme: dark; }
      @layer intent-ui-reset { html, :host { line-height: 1.5; } button, input { font: inherit; } }
      .hover\\:bg-x { &:hover { background: red; } }
      @keyframes spin { to { transform: rotate(360deg); } }
    `);
    expect(out).toMatch(/@layer intent-ui-tokens \{\s*:root \{ --color-kumo-brand: #f6821f; \}/);
    expect(out).toContain('[data-mode="dark"] { color-scheme: dark; }');
    expect(out).not.toContain("line-height: 1.5");
    expect(out).toContain(":where([data-intent-ui-root] button), :where([data-intent-ui-root] input)");
    expect(out).toContain(".hover\\:bg-x:where([data-intent-ui-root] *) { &:hover");
    expect(out).toContain("to { transform: rotate(360deg); }");
  });
});
