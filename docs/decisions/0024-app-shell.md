# ADR 0024: An app shell, so the whole screen can be generated

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-29 |
| **Refines** | [ADR 0010](0010-command-menu-is-the-only-chrome.md) (no fixed chrome), [ADR 0011](0011-generated-pages-and-routes.md) (pages and routes), [RFC 0003](../rfcs/0003-intents-and-persistence.md) §4 |

## Context

A document's pages each have their own layout. That suits one generated page inside a host's
product, but not a whole site built from scratch: navigation and a header appear on every
page, so the model would have to rebuild them on each one, and they'd drift apart. The example
host had its own fixed sidebar and header around a generated body; we want everything on screen,
navigation included, to be generated and changeable, with the host keeping only a way into
Intent UI's settings.

## Decision

1. **A document may name a shell page** (`spec.shell`). The shell's layout has one `outlet`
   node where the current page renders; its blocks (navigation, a header) show and load with every
   page. It takes no params and isn't a route. Without `shell`, nothing changes.
2. **Only the shell has an outlet, exactly one.** Page changes may move it but not add or remove
   it (checked in `applyPageChanges`); documents are checked as a whole (`shellIssues`, RFC 0003
   §12 rule 6).
3. **Compose changes the shell and the page in one answer.** `compose_changes` has an optional
   `shell` part with the same shape as a page's changes (layout ops, blocks, placements…), sharing
   the top-level `sources`. "Build me a dashboard" can add the navigation and the first page at
   once. Right-clicking a shell block edits it like any block; right-clicking the shell's layout
   asks compose to change the shell.
4. **Navigation uses what pages already have.** Links `navigate` to pages that exist, or are
   `intent`s with `open: "page"` for sections not built yet (built on first click, ADR 0011). A
   `Link` to the page being shown is styled as current automatically (`leadsTo`), so the model
   doesn't need to track the current page.
5. **Apps start with an empty shell.** `POST /workspaces` with `app: true` (the SDK's
   `<GeneratedPage app>`) creates a blank page inside a shell whose layout is just the outlet. Other
   documents have no shell, and the model isn't offered one.

## Alternatives

- **Navigation on every page.** No spec change, but it's copied per page, drifts, and costs
  tokens on every page built.
- **Host-drawn chrome from data** (a fixed nav component fed the page list). Easy, but it isn't
  generated or changeable, which is the point.
- **A separate `shell` object instead of a page.** Pages already have layouts, blocks and
  validation; reusing them keeps amend, compose, data loading and the renderer working with
  small changes.

## Consequences

- The example host is now a blank-slate site: one generated app at `/`, with only a corner menu
  (settings, start over).
- Shell blocks' data reloads with every page change (their last data stays on screen meanwhile);
  shell views aren't saved as snapshots on pages with params.
- Progressive compose (ADR 0017) streams the page's part; the shell's part appears with the result.
- Shell blocks can't use the page's route params; a shell that should react to the page would
  need a new, explicit fact (like `/meta`), not `$route`. App-wide params are the exception
  ([ADR 0025](0025-app-wide-params.md)).

## Addendum: documents without a shell can become apps (2026-11-29)

Supersedes the last sentence of decision 5. Documents made before shells existed (or by an older
server) built their navigation into every page, and the copies drifted. Now:

- A compose answer's `shell` part creates an empty shell (just the outlet, `withShell`) when the
  document has none, then applies to it. The prompt says whether there's a shell.
- `otherPages` carries structural changes to other pages (layout ops, placements, block patches,
  removals; no new blocks), so "move the sidebar into the app shell" can rebuild it once and take
  every page's copy off in one validated answer. The prompt includes each other page's layout and
  which blocks sit where, not their trees.
- `<GeneratedPage app>` reports a document without a shell, and suggests asking for this.

Neither is part of the document format: RFC 0003 is unchanged.
