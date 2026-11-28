# Generated pages

`<GeneratedPage>` puts a fully generated page on one of your routes. Users describe what they want
with the command menu (⌘K), and a real page is built from your data: tables, charts, forms,
dialogs, and further pages they can click into.

## Add one to a route

```tsx
import { GeneratedPage } from "@intent-ui/react";

// React Router
<Route path="/views/:id/*" element={<ViewRoute />} />

function ViewRoute() {
  const { id } = useParams();
  return <GeneratedPage basePath={`/views/${id}`} id={id} />;
}
```

- `id` is the document to show. Documents belong to the signed-in user.
- `basePath` is where the page is mounted. Pages it creates later (when an intent opens a page)
  live under it: `/views/abc/<page>?param=value`. Make sure your route matches those too (the `/*`).

## Start from scratch

Leave out `id` and a new, empty document is created on first render. Store the id it reports, so
the user can come back to it:

```tsx
<GeneratedPage
  basePath="/views/new"
  title="Untitled view"
  onCreate={(id) => {
    saveViewForUser(id);
    navigate(`/views/${id}`, { replace: true });
  }}
/>
```

Listing a user's views and naming them is up to your app: keep the ids you get from `onCreate`,
as in the example host's sidebar. To delete one, call `deleteGeneratedPage(id)` and drop it from
your list.

## Building with the command menu

On a generated page, ⌘K (Ctrl+K) opens the command menu: describe a page or a change and it's
built while the model writes, block by block. The menu also lists the document's pages and can
refresh its data.

If ⌘K already means something in your app, pick another shortcut, or turn it off and open the menu
from your own UI:

```tsx
<IntentUIProvider shortcut="mod+shift+k">     {/* "mod" is ⌘ on macOS, Ctrl elsewhere */}
<IntentUIProvider shortcut={false}>           {/* then: useIntentUI().openCommandMenu() */}
```

Right-clicking part of a generated page changes just that part, the same way as on your own
pages.

## Pages that link to pages

Generated buttons and rows can carry an intent that opens a page, e.g. "Go to this customer's
details". The first click generates the page, with URL params filled from the clicked row (so one
page serves every customer), and navigates to it. Later clicks go straight there.

Links inside generated pages go through the History API by default. If your router needs to know
about navigation (Next.js does), pass its navigate function:

```tsx
const router = useRouter();
<IntentUIProvider navigate={(href, { replace }) => (replace ? router.replace(href) : router.push(href))}>
```

See [Frameworks and routers](/docs/frameworks) for React Router and Next.js.

## When customizations are off

With the master switch off, a generated page shows a short message with a button to turn
customizations back on. Show your own content instead by passing children:

```tsx
<GeneratedPage basePath={`/views/${id}`} id={id}>
  <YourDefaultDashboard />
</GeneratedPage>
```

## Data on generated pages

Generated pages read data from sources: the tools you offer from your own API, services the user
connects (GitHub, Linear, Cloudflare, any remote MCP server), static data, and web research. Each
block shows where its data came from and how fresh it is. See [Data and tools](/docs/data-and-tools).
