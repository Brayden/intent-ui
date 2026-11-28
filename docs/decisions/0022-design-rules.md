# ADR 0022: A product's design rules (DESIGN.md) in every prompt

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-27 |
| **Refines** | ADR 0006 (brand policy on CSS), ADR 0016 (prompt caching) |

## Context

Brand colors, fonts and spacing are enforced on the compiled CSS (ADR 0006), and a product can
limit and replace components (`catalog.only`, bindings). But how a product composes pages is
house style no catalog captures: an h1 with a subtitle under it, when a list gets a search bar
and where its action goes, a product empty state versus a filter's. Every product decides these
differently.

## Decision

- **One Markdown document per product**, written by its team: the managed API's dashboard has a
  "Design rules" section (with a template and the last 20 versions), and a self-hosted server
  passes `design` to `createIntentUIHandler` (e.g. a DESIGN.md imported as text).
- **Server-side only.** It's attached to the project or the handler, never sent by the browser, so
  users can't change a product's rules and requests don't carry it.
- **In every generation that builds UI** (compose, generated pages, intents, right-click edits,
  host edits; not research refreshes), as its own system block before the prompt-specific one.
  The request prefix is tools → system, so that block is cached together with the tool
  definitions: the same for every user of a product, read back at about a tenth of the cost.
  Prompt-specific text (guides, the user's tools) follows with its own breakpoint.
- **Compact on the wire:** HTML comments (notes for the team) are dropped, trailing spaces and runs
  of blank lines collapsed; up to 12,000 characters of what remains (about 3,000 tokens).
- **Rules and preferences:** a heading or item marked "(rules)" always applies, even over a user's
  request (the model says so if it can't comply); everything else is the product's preference,
  which a user's explicit request overrides. The rules take precedence over our general guidance.

## Consequences

- Products shape layout and patterns without code, and changes apply to the next generation.
- Rules in prose are followed, not guaranteed. What must hold should also be enforced: brand
  policy on CSS, component bindings (e.g. a table that is always sortable), `catalog.only`.
- Follow-ups: linking example blocks from the document (the model follows examples best), checking
  "(rules)" after generation, a "try a prompt" preview next to the editor, syncing DESIGN.md from
  a repo to a managed project.
