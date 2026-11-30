# How it works

Intent UI never generates code. The model writes a **document**: plain JSON that says which
components to show, where their data comes from, and what happens on click. Your app renders that
document with real components, and the server validates it, stores it, and keeps its data fresh.
Everything below follows from that.

## Documents

A document describes one user's generated pages:

- **Pages** have a layout and, optionally, URL params (`?range=7d`) that decide what data loads.
- **Blocks** sit on pages. Each one is a small tree of components plus a **view**: an expression
  that shapes its data into exactly what the components show.
- **Sources** are where data comes from: a tool on your API or a connected service, static data,
  or web research. Blocks name the sources they read.
- An app can have a **shell**: a page that frames every other page (navigation, a header), with an
  outlet where the current page renders. Its params are app-wide, like a selected account
  ([Generated pages](/docs/generated-pages#make-your-whole-app-generated)).

```jsonc
{
  "pages": { "overview": { "title": "Overview", "params": { "range": { "description": "7d or 14d", "optional": true } }, … } },
  "sources": { "workers": { "kind": "tool", "id": "workers", "connection": "acme", "tool": "list_workers", "args": {}, "normalize": "$", … } },
  "blocks": {
    "kpis": {
      "page": "overview",
      "inputs": { "w": "workers" },
      "view": { "expr": "{ \"count\": $count($w) }" },
      "root": "stat",
      "nodes": { "stat": { "type": "Stat", "props": { "label": "Workers", "value": { "path": "/count" } } } }
    }
  }
}
```

Because data is declared rather than pasted into the UI, a page is live: reload it tomorrow and it
shows tomorrow's numbers, with no model call. The model is only used when someone asks for
something new.

## The component catalog

Generated UI can only use **catalog types**: `Text`, `Stat`, `DataTable`, `TimeseriesChart`,
`Dialog`, and so on (see the [Component catalog](/docs/components)). Each type has a schema, a
description the model reads, and an implementation. The server rejects anything that doesn't
validate, and the model repairs it before you ever see it.

The built-in implementations use Cloudflare's Kumo design system. Bind any type to your own
component and generated UI uses it instead: see [Your components](/docs/your-components).

## Intents: UI that's generated on first click

A button or a table row can carry an **intent** instead of a fixed action:

```jsonc
{ "type": "MenuItem", "props": { "label": "Edit" },
  "action": { "name": "intent", "params": { "id": "edit-member", "prompt": "Edit this team member", "item": { "path": "$item" } } } }
```

The first click generates the UI that intent describes (a dialog, or a whole page with its own
URL), built for the clicked item's shape rather than its values. It's saved as a **template**, so
every later click, on any row, renders instantly with no model call. Differently worded intents
that need the same UI reuse the same template.

## Customizations of your pages

On your own pages, Intent UI doesn't touch your code. A right-click change is saved as a
**customization** (a patch) that targets an element by the id the build plugin gave it:

| Change | What happens |
|---|---|
| Hide | The element is hidden with CSS. |
| Insert | A generated block appears before or after it. |
| Replace | The element is hidden but stays in the page, and a generated block takes its place. |

Inserted and replacing blocks can read the target's live content (a table's rows, a list's items,
its text) as `$host`, so they follow your data as it changes. They can also declare their own
sources. Customizations re-apply as your app re-renders and navigates, and disappear when the
master switch is off. See [Customizing your pages](/docs/customizing-pages).

## Where things run

- **In the browser**, the provider loads the user's customizations, applies them as your pages
  render, and renders generated pages and blocks.
- **In your Worker**, the handler runs generation (the model never talks to the browser), loads
  data through the gatekeeper, validates every document and change, and stores everything in
  Durable Objects, one set per user.
- **At build time**, the plugin tags your JSX so elements can be targeted.

## Determinism

Given the same document, data and time, every render is the same. Models are called only when
someone asks for something new: composing a page, changing one, or clicking an intent for the
first time. Never on load, navigation or refresh.
