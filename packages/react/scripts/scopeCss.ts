import postcss, { type AtRule, type Container, type Rule } from "postcss";

/*
 * Scopes the SDK's stylesheet to Intent UI's own elements (ADR 0023): `[data-intent-ui-root]` roots
 * and their descendants. Kumo and Tailwind's rules then never style the host's page, and the
 * host's element rules (`button { … }`, `td { … }`) can't beat them inside Intent UI:
 *
 * - Utilities and component rules keep their own specificity and gain `:where([data-intent-ui-root] *)`
 *   on their subject (zero specificity), so they only match inside Intent UI.
 * - The reset (Tailwind's preflight, in the `intent-ui-reset` layer) is wrapped whole in `:where()`:
 *   zero specificity, so any class still wins over it. Rules for html/body are dropped, so
 *   Intent UI inherits the host's font and line height.
 * - Rules that only set custom properties (the theme's tokens) or `color-scheme` stay global:
 *   tokens and light/dark need to reach Intent UI's elements wherever they are. Top-level ones
 *   move into the `intent-ui-tokens` layer, so the host's own values for them win.
 */

export const SCOPE = "[data-intent-ui-root]";
export const RESET_LAYER = "intent-ui-reset";
/** Kumo's token values: layered, so a host that sets the same variables always wins. */
export const TOKENS_LAYER = "intent-ui-tokens";

/**
 * Properties Kumo never sets, so a host's element rules (`button { text-transform: uppercase }`,
 * `td { color: red }`) would reach Intent UI. One attribute's specificity beats element rules and
 * ties with a class, so it goes before the utilities: any class set on purpose still wins.
 */
export const GUARD_CSS = `${SCOPE} :where(button, input, select, textarea) { text-transform: none; letter-spacing: normal; }
${SCOPE} :where(td, th, caption) { color: inherit; text-align: inherit; }
`;

/** A selector's trailing pseudo-elements (`::placeholder`, `::-webkit-scrollbar`…), split off. */
function splitPseudoElement(selector: string): [string, string] {
  const match = /((?:::[\w-]+(?:\([^)]*\))?)+)$/.exec(selector);
  return match ? [selector.slice(0, match.index), match[1] ?? ""] : [selector, ""];
}

/** `X` → `X:where([data-intent-ui-root] *)`: X, only inside Intent UI. */
export function scopeSelector(selector: string): string {
  const [subject, pseudo] = splitPseudoElement(selector.trim());
  return `${subject || "*"}:where(${SCOPE} *)${pseudo}`;
}

/** `X` → `:where([data-intent-ui-root] X)`: X inside Intent UI, with no specificity. */
export function scopeResetSelector(selector: string): string {
  const [subject, pseudo] = splitPseudoElement(selector.trim());
  return `:where(${SCOPE} ${subject || "*"})${pseudo}`;
}

const isKeyframes = (node: Container | undefined): boolean =>
  !!node && node.type === "atrule" && /keyframes$/i.test((node as AtRule).name);

/** True if the rule sits in the reset layer. */
function inResetLayer(rule: Rule): boolean {
  for (let node: Container | undefined = rule.parent; node; node = node.parent) {
    if (node.type === "atrule" && (node as AtRule).name === "layer" && (node as AtRule).params.trim() === RESET_LAYER) return true;
  }
  return false;
}

/** Rules that only define tokens (custom properties) or the color scheme. */
function isGlobalOnly(rule: Rule): boolean {
  let any = false;
  for (const node of rule.nodes ?? []) {
    if (node.type === "comment") continue;
    if (node.type !== "decl") return false;
    any = true;
    if (!node.prop.startsWith("--") && node.prop !== "color-scheme") return false;
  }
  return any;
}

const DOCUMENT_ROOTS = /^(html|:host|body|:root)$/;

export function scopeCss(css: string): string {
  const root = postcss.parse(css);
  const tokens = postcss.atRule({ name: "layer", params: TOKENS_LAYER });
  root.walkRules((rule) => {
    // Nested rules (`&:hover { … }`) follow their scoped parent; keyframe steps aren't selectors.
    if (rule.parent?.type === "rule" || isKeyframes(rule.parent as Container)) return;
    if (isGlobalOnly(rule)) {
      if (rule.parent?.type === "root") tokens.append(rule.remove());
      return;
    }
    if (inResetLayer(rule)) {
      const selectors = rule.selectors.filter((selector) => !DOCUMENT_ROOTS.test(selector.trim()));
      if (selectors.length === 0) return void rule.remove();
      rule.selectors = selectors.map(scopeResetSelector);
      return;
    }
    rule.selectors = rule.selectors.map(scopeSelector);
  });
  if (tokens.nodes?.length) root.prepend(tokens);
  return root.toString();
}
