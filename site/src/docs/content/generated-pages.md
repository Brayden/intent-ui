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

## Make your whole app generated

Pass `app` and mount it at your root, and everything on screen is generated, navigation and header
included. Users start from a blank page and describe the app they want ("a dashboard with a
sidebar: Overview, Workers, Zones"):

```tsx
<GeneratedPage app basePath="/" id={siteId} onCreate={saveSiteId} title="Home" />
```

An app document has an **app shell**: one layout that frames every page, with an outlet where the
current page renders. What belongs on every page (a sidebar, a top bar, an account switcher, a
footer) goes in the shell, so it's built once and stays the same as users move around.

- **Navigation.** Sidebar links go to pages that exist, or to sections that don't yet: those are
  built the first time someone clicks them. A link to the page being shown is marked as current
  automatically.
- **Changing it.** Right-click the sidebar or header to change it, or ask in ⌘K ("add a Settings
  link to the sidebar"). A request can change the shell and the current page together.
- **App-wide choices.** A control in the shell can set a value every page reads, such as the
  selected account: it's kept in the URL (`?account=…`), carried to every page you open, and data
  reloads when it changes. Ask for it ("when the account changes, load every page's data for that
  account").
- **Existing documents.** A document made without `app` has no shell: if it has navigation, each
  page has its own copy. Ask in ⌘K to "move the sidebar into the app shell and remove it from every
  page", and it's converted. Until then the SDK logs a warning on load.

Keep a way into Intent UI's settings outside the generated app, for example a small button that
calls `useIntentUI().openSettings()`, so users can always reach connections and the master switch.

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
