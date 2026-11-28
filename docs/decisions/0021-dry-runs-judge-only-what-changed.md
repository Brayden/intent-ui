# ADR 0021: Dry runs judge only what a change adds

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-27 |
| **Refines** | RFC 0002 §5.6 rule 5 (dry-run at generation time) |

## Context

Before a change is saved, the server loads the page with it and sends failures back to the model.
It counted every source on the page. So when GitHub rate-limited an existing repo list, "add a
refresh button" was declined: the model can't fix GitHub's limit, so the change never saved, even
though it didn't touch the data.

## Decision

A dry run blocks a change only for what the change commits:

- **Sources:** a source the change adds or replaces must load. A source it doesn't touch may fail
  for reasons outside the change (a rate limit, an outage, a page that isn't open); it's shown
  on the page where its data goes, as on any load, and doesn't block.
- **Inherited failures:** a source that failed because one of its inputs did is reported through
  that input (so only if the change touched the input).
- **Views:** a new block's view is checked unless one of its inputs failed to load, since it can
  only be evaluated with `null` then.

This applies to composing (⌘K, generated pages) and to right-click changes.

## Consequences

- UI changes save while a data source is down; the block keeps showing why its data didn't load.
- A new block reading a failing existing source is saved without its view having seen real data.
  It's checked on the next load like any view, and a later edit can fix it.
- A new source that can't load still blocks: there's no data to check its shape against.
