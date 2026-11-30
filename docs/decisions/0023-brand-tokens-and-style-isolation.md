# ADR 0023: Brand tokens, and Intent UI's styles kept to its own elements

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-28 |
| **Refines** | ADR 0006 (brand policy on CSS), ADR 0018 (SDK hardening), ADR 0022 (design rules) |

## Context

Generated UI is drawn with Kumo, styled by its tokens (`--color-kumo-brand`, `--text-color-kumo-link`…).
A host wants it in its own colors, which its CSS already defines. And the SDK's stylesheet, for
hosts without Tailwind, met the host's CSS in both directions: Kumo assumed Tailwind's reset (a
browser border on some buttons), our utilities could restyle host elements sharing a class name
(`.flex`, `.px-3`), and the host's unlayered element rules (`button { … }`, `td { … }`) beat our
layered utilities inside Intent UI.

## Decision

**Brand tokens.** A host maps Kumo tokens to CSS variables it already defines
(`{ "--color-kumo-brand": "--acme-purple" }`): the server's `brandTokens` option, or "Brand tokens"
in the dashboard. Only names are stored and validated (a known Kumo token, a variable name), never
colors, so the host's CSS stays the source of truth: light and dark mode and per-customer themes
follow it. The server returns the mapping from `GET /capabilities`; the provider writes one style
tag, `[data-intent-ui-root] { --color-kumo-brand: var(--acme-purple) }` (cached per endpoint, so it
applies before the request returns). The brand policy is unchanged: generated classes still use
Kumo token names, which now resolve to the host's values.

**Intent UI's elements are marked.** Generated pages, customization blocks in the host's page, and
one overlay container at the end of `<body>` carry `data-intent-ui-root`. Intent UI's menus,
dialogs, tooltips and toasts render into that container (`KumoPortalProvider`); the host's own
children get `<body>` back, so the host's own Kumo overlays don't move. (`data-intent-ui` on
`<html>` remains the on/off state.)

**The SDK's stylesheet only applies there** (`packages/react/scripts/scopeCss.ts`, at build):
- utilities and component rules keep their specificity and gain `:where([data-intent-ui-root] *)`,
  so they never match the host's elements, and they're unlayered, so the host's element rules
  can't beat them inside Intent UI;
- Tailwind's reset is included, wrapped in `:where()` (zero specificity) in the lowest layer, minus
  its html/body rules, so Intent UI inherits the host's font;
- a short guard resets properties Kumo never sets but hosts often do on elements
  (`text-transform`, `letter-spacing` on controls; `color`, `text-align` on table cells);
- Kumo's token values sit in a low layer, so a host that sets the same variables wins.

## Consequences

- A host restyles Intent UI with its own variables, without code, and nothing of the SDK's CSS
  reaches the host's page. Verified on a host page with hostile global CSS and colliding class names.
- Host rules more specific than a class (`.content table td`) can still reach Intent UI; full
  isolation (shadow DOM) would also cut bound host components off from the host's CSS.
- Hosts that compile our classes with their own Tailwind use their own (global) CSS, as before;
  brand tokens work for them the same way.
- Not yet: the host's own token names in generated classes (beyond re-mapping Kumo's), fonts and
  radius as tokens, icon bindings.
