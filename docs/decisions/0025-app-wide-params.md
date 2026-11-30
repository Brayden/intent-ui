# ADR 0025: App-wide params on the shell

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-29 |
| **Refines** | [ADR 0024](0024-app-shell.md) (app shell), [ADR 0011](0011-generated-pages-and-routes.md) (routes), [ADR 0013](0013-interactive-data-inputs-drive-the-url.md) (inputs drive the URL), [RFC 0003](../rfcs/0003-intents-and-persistence.md) §4, §4.1, §12 |

## Context

An app's header often holds a choice every page depends on, such as the account a switcher
picks. Nothing could carry it: UI state (`/ui/...`) belongs to one block, and route values were
per page. The shell took no params, a page only accepted the params it declared, and links
carried only their target's params, so the choice was dropped on every navigation. An edit that
added an `account` param to the shell was rejected when the document was saved.

## Decision

1. **The shell's params are app-wide.** Every page accepts them as if it declared them
   (`withAppParams`), and every source and view reads them as `$route.<name>`. Shell blocks read
   only these.
2. **They follow you.** Navigating (links, intents that open pages, the command menu) carries their
   current values (`appValues`) unless the link sets them.
3. **They're optional, and declared once.** A page can't declare a param the shell declares, and
   every shell param is optional, so every page opens without it (sources use `when`, or a
   default, while it's unset). Checked by `shellIssues` (RFC 0003 §12 rule 6), on compose and edit
   results before they're applied, so a bad change is declined rather than failing to save.
4. **The URL holds the choice** (ADR 0013). A Select in the shell binds `/route/account`: picking
   changes the URL, and only the blocks that read the param (the page's and the shell's) reload.
5. **Compose sets them with `shellParams`**, creating the shell if needed. A right-click edit on a
   shell block sets them with `pageParams`, like any page.

## Alternatives

- **App-level UI state** (a document-wide `/ui`). Not in the URL, so not linkable or shareable,
  and it would be a second state mechanism next to route values.
- **Each page declares `account`.** Repetitive, easy to forget on one page, and links still drop it.
- **Shell blocks read the whole page route.** Breaks "only declared params reach the document"
  and makes the shell depend on each page's params.

## Consequences

- A header account switcher, workspace picker or environment toggle works across the app.
- Views computed for a non-default app-wide value aren't saved as snapshots, so a reload starts
  from the default's data.
- Route-reading checks now count app-wide params: a page or shell block may write them.
