# Intent UI SDK

Add Intent UI to an existing React app on Cloudflare: users generate new pages, and right-click any
part of your own pages to change it, using your components and your data. Three packages:

| Package | What it is |
|---|---|
| [`@intent-ui/react`](react/) | `<IntentUIProvider>`, `<GeneratedPage>`, `<Protected>`, component bindings, settings, the master switch, and `styles.css` |
| [`@intent-ui/server`](server/) | The API as a Cloudflare Worker handler (generation, data sources, connections, customizations), stored in Durable Objects |
| [`@intent-ui/build-plugin`](build-plugin/) | Tags your JSX elements with stable ids so any part of a page can be customized. Vite, webpack, Turbopack, Next.js |

Requirements: React 18 or 19, a Cloudflare Worker, and an Anthropic API key. Install `echarts`
too if generated pages should draw charts (optional; loaded only when a page has a chart).

## Managed (no server)

Create a project in the dashboard (`/dashboard` on the Intent UI site), add your Anthropic API key
(every project brings its own) and your app's origins, and pass the publishable key. Nothing
else to run:

```tsx
<IntentUIProvider publishableKey="pk_live_…">
  <App />
</IntentUIProvider>
```

Users are anonymous per browser until you pass `getToken`, which returns a token your server
signs with `createUserToken({ secretKey, userId })` from `@intent-ui/server/token`. You still add
the build plugin (step 2 below).

## Quick start (self-hosted)

```sh
npm install @intent-ui/react @intent-ui/server @intent-ui/build-plugin @cloudflare/kumo @phosphor-icons/react
npx wrangler secret put ANTHROPIC_API_KEY   # locally: ANTHROPIC_API_KEY=… in .dev.vars
```

**1. Worker** — mount the handler and export its Durable Objects:

```ts
// worker.ts
import { createIntentUIHandler } from "@intent-ui/server";
export { WorkspaceStore, WorkspaceDirectory, ConnectionsStore } from "@intent-ui/server";

const intentUI = createIntentUIHandler({
  // Who's signed in, from your own session. null → 401.
  session: async (request, env) => {
    const user = await getUserFromYourSession(request, env);
    return user ? { userId: user.id } : null;
  },
});

export default {
  async fetch(request, env, ctx) {
    return (await intentUI(request, env, ctx)) ?? yourApp.fetch(request, env, ctx);
  },
};
```

```jsonc
// wrangler.jsonc (add to yours)
{
  "compatibility_flags": ["nodejs_compat", "enable_request_signal"],
  "durable_objects": {
    "bindings": [
      { "name": "WORKSPACES", "class_name": "WorkspaceStore" },
      { "name": "DIRECTORY", "class_name": "WorkspaceDirectory" },
      { "name": "CONNECTIONS", "class_name": "ConnectionsStore" }
    ]
  },
  "migrations": [{ "tag": "intent-ui-v1", "new_sqlite_classes": ["WorkspaceStore", "WorkspaceDirectory", "ConnectionsStore"] }]
}
```

**2. Build** — tag your components (before the React plugin):

```ts
// vite.config.ts
import intentUI from "@intent-ui/build-plugin/vite";
export default defineConfig({ plugins: [intentUI(), react()] });
```

Next.js: `export default withIntentUI(config)` from `@intent-ui/build-plugin/next`.

**3. React** — wrap your app:

```tsx
import { IntentUIProvider } from "@intent-ui/react";
import "@intent-ui/react/styles.css";

<IntentUIProvider>
  <App />
</IntentUIProvider>
```

That's it: right-click anything on your pages to change it. The provider and the handler both
default to `/intent-ui/api`.

**4. Your components (optional)** — draw generated UI with your design system:

```tsx
import { defineBindings, formatValue } from "@intent-ui/react";

const components = defineBindings({
  Button: ({ props, fireAction }) => <MyButton onClick={() => void fireAction()}>{props.label}</MyButton>,
  Badge: ({ props }) => <MyBadge tone={props.variant}>{formatValue(props.text)}</MyBadge>,
});

<IntentUIProvider components={components}>…</IntentUIProvider>
```

Types you don't bind keep the built-in Kumo look. See [react/BINDINGS.md](react/BINDINGS.md).

The server can also run as its own Worker, with your front end hosted anywhere: list the front
end in `allowedOrigins` and point the provider's `endpoint` at the Worker.

## The server handler

| Option | |
|---|---|
| `session(request, env)` | **Required.** `{ userId }` or `null`. Each user gets their own pages, connections and customizations. Locally: `() => ({ userId: "dev" })`. |
| `basePath` | Default `"/intent-ui/api"`. |
| `tools` | Your own API as tools, so generated UI can read (and, with confirmation, change) your data: `Connection[]` or `(request, env, session) => Connection[]`. |
| `allowedOrigins` | Front-end origins other than the Worker's: they get CORS (with credentials) and may make state-changing requests, so the server can run as its own Worker. Cross-site writes are refused otherwise. |
| `beforeGenerate(context, env)` | Rate-limit or budget generation: throw or return a `Response` (e.g. 429) to refuse. |
| `onUsage(usage, context, env)` | Tokens per model call, for metering. |
| `catalog` | Your own component types for the model, and `only` the types new UI may use (from `defineCatalog`). |

A `Connection` is `{ id, name, tools: ToolInfo[], call(tool, args) }`; each `ToolInfo` has a name,
description, JSON input schema, `readOnly`, and `destructive` (asks the user to confirm). Read-only
tools can feed generated UI's data; writes run only from a user's click.

## The provider

| Prop | |
|---|---|
| `endpoint` | Where the handler is mounted. Default `"/intent-ui/api"`. |
| `fetch`, `headers` | For APIs on another origin or token auth: `headers={async () => ({ authorization: \`Bearer ${await getToken()}\` })}`. |
| `navigate(href, { replace })` | Your router's navigation (React Router's `navigate`, Next's `router.push`), used by links inside generated pages. Default: the History API. |
| `routes` | Your route patterns (`"/users/:id"`, `"/docs/*"`): a change made on one user's page applies to every user's page. |
| `canEdit` | Whether this user may change pages (right-click). Default true; customizations show either way. |
| `defaultEnabled` | The master switch's default. Default true. |
| `components` | Your components for catalog types ([BINDINGS.md](react/BINDINGS.md)). |
| `catalog`, `fallback` | Your own component types and the only types new UI may use (pass the same `catalog` to the server); what draws types you didn't bind (`"kumo"`, `"none"` or a component). |
| `shortcut` | Command menu shortcut on generated pages. Default `"mod+k"`; `false` to turn it off. |
| `redact(text, element)` | Scrub private data from the selected element's text before it's sent to the model. |
| `onError(error, { action })` | Errors that can't be shown in place. Default `console.error`. |
| `patches` | Customizations you supply in code. |

Then, wherever you like:

```tsx
// A fully generated page on one of your routes (omit id to start from scratch).
<Route path="/views/:id/*" element={<GeneratedPage basePath={`/views/${id}`} id={id} />} />

// Areas users can't change, and whose content is never sent to the model.
<Protected reason="Billing"><BillingSummary /></Protected>

// Your own entry points.
const { openSettings, openCommandMenu, mutationsEnabled, setMutationsEnabled } = useIntentUI();
```

- **Master switch:** off shows your app exactly as it ships. `?intent-ui=off|on` overrides it for
  one page view; `<html data-intent-ui="on|off">` reflects it for your CSS.
- **Styles:** `styles.css` has Kumo's tokens and every utility the SDK uses, without a CSS reset,
  so it won't restyle your app.
- **Keyboard:** the context-menu key (or Shift+F10) on a focused element opens the change prompt.
  Shift+right-click keeps the browser's menu.

## Try it in this repo

`examples/host` is a sample dashboard using the SDK. From the repo root, run `npm run dev` (the
Intent UI Worker, port 5173) and `npm run dev:example` (port 5174), then open
http://localhost:5174. See [examples/host/README.md](../examples/host/README.md).

## Developing the packages

- `npm run sdk:build` (needs [Bun](https://bun.sh)) writes each package's `dist/`.
- `npm run sdk:pack` also packs them into `dist/sdk/*.tgz`, to try in another project before publishing
  (`npm install ../intent-ui/dist/sdk/intent-ui-react-0.1.0.tgz …`).
- `npm test` runs the unit tests (Bun).
- Releasing: bump the versions and changelogs, then push a tag `sdk-v<version>`; the release
  workflow builds, tests and publishes all three to npm.

## Next

1. Hosts' own components as new catalog types (name, description, props schema, component),
   registered with the server handler so the model can use them.
2. Host page context for sources (account, zone), and inputs (e.g. a timeframe select) that
   change what sources load.
3. More customization operations: move, and props on components recognized as catalog types.
4. Plain REST APIs (from an OpenAPI document) as connections, next to MCP servers.
