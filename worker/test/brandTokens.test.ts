import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { brandTokensCss, brandTokensIssue, KUMO_TOKENS } from "../../shared/theme";

describe("brand tokens", () => {
  test("cover exactly the installed Kumo's themeable tokens", () => {
    const css = readFileSync(new URL("../../node_modules/@cloudflare/kumo/dist/styles/theme-kumo.css", import.meta.url), "utf8");
    const installed = [...new Set([...css.matchAll(/^\s*(--(?:text-)?color-kumo-[a-z0-9-]+):/gm)].map((m) => m[1]))].sort();
    expect([...KUMO_TOKENS].sort()).toEqual(installed as string[]);
  });

  test("map tokens to the host's variables, inside Intent UI's elements only", () => {
    expect(brandTokensCss({ "--color-kumo-brand": "--acme-purple", "--text-color-kumo-link": "--acme_link" })).toBe(
      "[data-intent-ui-root]{--color-kumo-brand:var(--acme-purple);--text-color-kumo-link:var(--acme_link);}",
    );
    expect(brandTokensCss({})).toBe("");
  });

  test("refuse anything that isn't a Kumo token mapped to a variable name", () => {
    expect(brandTokensIssue({ "--color-kumo-brand": "--acme-purple" })).toBeNull();
    expect(brandTokensIssue({ "--color-red-500": "--x" })).toContain("isn't a Kumo token");
    expect(brandTokensIssue({ "--color-kumo-brand": "#6b4eff" })).toContain("isn't a CSS variable");
    expect(brandTokensIssue({ "--color-kumo-brand": "--x);}body{display:none" })).toContain("isn't a CSS variable");
  });
});
