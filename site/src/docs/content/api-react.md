# @intent-ui/react

```bash
npm install @intent-ui/react @cloudflare/kumo @phosphor-icons/react
```

Peer dependencies: React 18 or 19, `@cloudflare/kumo`, `@phosphor-icons/react` and `echarts`
(downloaded only when a page draws a chart, but your bundler needs it installed). The module is client-only (`"use client"`) and safe to render on the server.

## IntentUIProvider

Wrap your app (or the part that uses Intent UI) once.

```tsx
<IntentUIProvider endpoint="/intent-ui/api" routes={["/users/:id"]}>
  <App />
</IntentUIProvider>
```

| Prop | Type | Default | |
|---|---|---|---|
| `publishableKey` | `string` | — | Your project's key (`pk_live_…`): use the managed API. |
| `getToken` | `() => string \| null \| Promise<…>` | — | With a publishable key: a user token your server signed (`createUserToken`). Without it, users are anonymous. |
| `apiUrl` | `string` | `"https://api.intent-ui.com"` | With a publishable key: where the managed API is. |
| `endpoint` | `string` | `"/intent-ui/api"` | Self-hosted: where your server handler is mounted. |
| `fetch` | `typeof fetch` | `fetch` | The fetch for API calls, e.g. one that sends credentials to another origin. |
| `headers` | `HeadersInit \| () => HeadersInit \| Promise<HeadersInit>` | — | Headers for every API call, e.g. an `authorization` token. |
| `navigate` | `(href, { replace }) => void` | History API | Your router's navigation, for links inside generated pages. |
| `routes` | `string[]` | `[]` | Route patterns (`/users/:id`, `/docs/*`); changes made on a match apply to every match. |
| `canEdit` | `boolean` | `true` | Whether this user may make changes (right-click), and see why a page's data failed to load. |
| `defaultEnabled` | `boolean` | `true` | The master switch's default for new visitors. |
| `components` | `ComponentBindings` | `{}` | Your components for catalog types. |
| `catalog` | `CatalogConfig` | — | Your own component types, and `only` the types new UI may use. Same as the server's. |
| `fallback` | `"kumo" \| "none" \| ComponentType` | `"kumo"` | What draws a type you didn't bind. |
| `shortcut` | `string \| false` | `"mod+k"` | The command menu shortcut on generated pages. |
| `redact` | `(text, element) => string` | — | Scrubs an element's text before it's sent to the model. |
| `onError` | `(error, { action }) => void` | `console.error` | Errors that can't be fully shown in place, including every failed data load with the service's message. |
| `patches` | `Patch[]` | `[]` | Customizations you supply in code, in addition to the user's. |
| `tools` | `PageToolDefinition[]` | `[]` | Your page's own tools, run in the browser. See [Your site's tools](/docs/your-sites-tools). |
| `webMCP` | `boolean` | `true` | Also use tools the page registers with WebMCP. |

## useIntentUI

Intent UI's state and actions, for your own UI. Must be called inside the provider.

| Field | Type | |
|---|---|---|
| `mutationsEnabled` | `boolean` | The master switch. |
| `setMutationsEnabled` | `(enabled: boolean) => void` | Changes it (remembered per browser). |
| `canEdit` | `boolean` | The provider's `canEdit`. |
| `openSettings` | `() => void` | Opens the settings dialog. |
| `openCommandMenu` | `() => void` | Opens the command menu on the current generated page. |
| `patches` | `HostPatch[]` | Every customization: yours and the user's. |
| `patchStatus` | `PatchStatus` | On this page: `applied`, `relocated`, `orphaned` and `refused` patch ids. |
| `removePatch` | `(id: string) => void` | Removes one of the user's customizations. |
| `endpoint` | `string` | The provider's endpoint. |
| `pageTools` | `{ name, description, readOnly }[]` | The page's tools Intent UI can use. |

## GeneratedPage

A fully generated page on one of your routes.

| Prop | Type | |
|---|---|---|
| `basePath` | `string` | Where it's mounted; pages it creates live under it. |
| `id` | `string` | The document to show. Omit to create a new one. |
| `onCreate` | `(id: string) => void` | Called with the new document's id when it started from scratch. |
| `title` | `string` | Title for a new document. Default `"Untitled page"`. |
| `app` | `boolean` | Start a new document as a whole app: navigation, header and everything else on screen is generated too, around its pages. Mount it at `basePath="/"` to make your whole site generated. |
| `children` | `ReactNode` | Shown instead while customizations are switched off. |

`deleteGeneratedPage(id)` deletes a page's document and everything built in it, for the current
user. Remove the id from your own list too.

## Protected

Marks part of your UI as off-limits. Renders a `display: contents` wrapper, so layout is
unchanged.

| Prop | Type | |
|---|---|---|
| `reason` | `string` | Shown to users who try to change it, e.g. "Billing details". |
| `children` | `ReactNode` | |

`isProtected(element)` and `protectedReason(element)` check the live DOM.

## IntentUISettings

The settings dialog, if you'd rather control it yourself: `<IntentUISettings open onOpenChange />`.
Most apps use `openSettings()` instead.

## Bindings

- `defineBindings(bindings)`: type-checks a bindings object and warns in development about types
  that are drawn by their parent.
- `bindComponent(definition, Component)`: the binding for one of your own types, with props typed
  from its schema. Spread it into `defineBindings`.
- `builtinComponent(type)`: the built-in implementation of a type, to wrap in a binding (e.g. a
  `DataTable` inside your card) instead of rebuilding it.
- `defineComponentType(definition)`, `defineCatalog({ types, only })`: your catalog. Also exported
  from `@intent-ui/react/catalog`, which has no React, for importing in your Worker.
- `ComponentBindings`, `BindingProps<K>`: the types behind it.
- `CatalogProps`, `CatalogType`: every catalog type and its props.
- `formatValue(value, format?)`: formats numbers, bytes, durations, dates and more the way
  generated UI does.

## Other exports

- `DEFAULT_ENDPOINT`: `"/intent-ui/api"`; `MANAGED_API_URL`: the managed API, `"https://api.intent-ui.com"`.
- `matchesRoute(pattern, pathname)`: the matcher `routes` uses.
- `ID_ATTRIBUTE` (`data-iui-id`), `PROTECTED_ATTRIBUTE` (`data-iui-protected`), `STATE_ATTRIBUTE`
  (`data-intent-ui`, on `<html>`).
- Types: `IntentUIProviderProps`, `IntentUIContextValue`, `Patch`, `PatchStatus`, `HostPatch`,
  `HostBlock`, `HostData`, `ErrorReporter`, `ShortcutSetting`, `ChildNode`.
