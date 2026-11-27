# Customizing your pages

With the provider in place, users can right-click anything on your pages and describe a change.
This page covers what they can do, and how you shape it.

## The right-click flow

1. The user right-clicks an element. The nearest tagged element is outlined and a prompt opens.
   **Larger area** walks up to its parent, e.g. from a cell to the whole table.
2. They describe the change ("hide this", "show these as cards", "add my open PRs next to this").
3. The server asks the model for a change, validates it (catalog, data, your style rules), and
   runs its data once against the real element and the user's real connections.
4. The change is applied immediately and saved for that user.

Right-clicking generated UI revises that customization, or removes it. Shift+right-click keeps the
browser's own menu. From the keyboard, the context-menu key (or Shift+F10) on a focused element
opens the prompt.

> [!NOTE]
> Elements are targeted by the ids the build plugin adds. Only elements that render their props
> carry one: HTML elements always do; your components do if they pass unknown props through to
> the DOM.

## Protected areas

Wrap anything that must never change in `<Protected>`:

```tsx
import { Protected } from "@intent-ui/react";

<Protected reason="Billing details">
  <BillingSummary />
</Protected>
```

Inside a protected area nothing can be hidden, replaced or inserted, and nothing that contains one
can be selected. Users who try see your `reason`. Because nothing inside can be selected, its
content is never sent to the model. Protection is checked against the live page, so components
rendered inside it from other files are covered too.

If you have your own wrapper that should mean the same thing, list it in the build plugin's
`protectedComponents` option.

## Changes that apply across a route

By default a change applies to the exact page it was made on. Tell the provider your route
patterns and a change made on one user's page applies to every user's page:

```tsx
<IntentUIProvider routes={["/users/:id", "/projects/:id/settings", "/docs/*"]}>
```

`:name` matches one path segment and a final `*` matches the rest. Paths that match no pattern
are saved exactly.

## Who can edit

Customizations show for everyone who has them. Whether a user can make new ones is separate:

```tsx
<IntentUIProvider canEdit={user.plan !== "free"}>
```

With `canEdit={false}`, right-click is left alone and the browser's menu shows as usual.

## The master switch

Every user can turn customizations off, which shows your product exactly as it ships: no
customizations and no generated pages. The choice is remembered per browser.

- `useIntentUI()` gives you `mutationsEnabled` and `setMutationsEnabled` for your own toggle.
- `?intent-ui=off` (or `on`) in the URL overrides it for one page view; handy for support.
- `<html data-intent-ui="on|off">` reflects it, for your own CSS.
- `defaultEnabled` on the provider sets the default for new visitors.

## The settings dialog

`openSettings()` from `useIntentUI()` opens Intent UI's settings: the master switch, the
customizations on this page (each one can be removed), and the user's data connections. Put it
wherever fits, e.g. in your account menu.

```tsx
const { openSettings } = useIntentUI();
<MenuItem onSelect={openSettings}>Customize this app…</MenuItem>
```

## After you ship a new version

Ids come from your source: a short hash of the file and component, plus the element's position in
it. Changing one component can shift the positions inside it, so every customization also
remembers what its target looked like (its tag and leading text):

- If the id still points at the same kind of element, the change applies as before.
- If not, Intent UI looks in the same component for the element with the same tag and text, or
  the only element with that tag, and applies the change there.
- Otherwise the customization is reported as **orphaned** and isn't applied. It never guesses
  between several candidates.

`useIntentUI().patchStatus` lists what applied, what was relocated, what's orphaned and what was
refused on the current page, and the settings dialog shows it to users.

## Sending less to the model

To make a change, the selected element's text (up to 4,000 characters, plus a table's rows or a
list's items) is sent to the model. Remove anything private first with `redact`:

```tsx
<IntentUIProvider redact={(text) => text.replace(/\b\d{4}(?: \d{4}){3}\b/g, "•••• •••• •••• ••••")}>
```

Areas that must never be sent at all belong in `<Protected>`.
