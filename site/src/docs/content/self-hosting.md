# Self-hosting

Prefer to run the server yourself, on your own Cloudflare account, with your own Anthropic key
and storage? This is the setup. (The [managed API](/docs/quick-start) needs none of it.)

Intent UI has two halves, and you set them up separately:

| | Runs in | Package | You add |
|---|---|---|---|
| **Server** | A Cloudflare Worker | `@intent-ui/server` | A handler, three Durable Objects, an API key |
| **Client** | Your React app (anywhere) | `@intent-ui/react`, `@intent-ui/build-plugin` | A build plugin and a provider |

They can live in one project, with the handler in the Worker that already serves your app, or in
two, with the server as its own Worker and your front end hosted anywhere. This page uses one
project; [Server and client](/docs/server-and-client) shows the split setup.

## Part 1: the server

### Install

```bash
npm install @intent-ui/server
```

### Mount the handler

The handler answers everything under `/intent-ui/api` and returns `null` for every other request,
so your app keeps handling those.

```typescript
// worker.ts
import { createIntentUIHandler } from "@intent-ui/server";
export { WorkspaceStore, WorkspaceDirectory, ConnectionsStore } from "@intent-ui/server";

const intentUI = createIntentUIHandler({
  // Who's signed in, from your own session (a cookie, a header). null answers 401.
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

> [!TIP]
> Trying it out before you have sign-in? `session: () => ({ userId: "dev" })` gives everyone the
> same user. Don't ship that: every visitor would share one set of pages and changes.

### Add storage and the API key

```jsonc
// wrangler.jsonc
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

```bash
npx wrangler secret put ANTHROPIC_API_KEY
# locally, in .dev.vars:  ANTHROPIC_API_KEY=sk-ant-…
```

That's the whole server. Later you can give it your own API as tools
([Data and tools](/docs/data-and-tools)) and limits ([Running the server](/docs/server)).

## Part 2: the client

### Install

```bash
npm install @intent-ui/react @cloudflare/kumo @phosphor-icons/react echarts
npm install -D @intent-ui/build-plugin
```

ECharts is downloaded only when a generated page draws a chart, but your bundler needs it
installed to build.

### Tag your components

The build plugin gives every JSX element in your source a stable id, so users can target any of
them. Add it before the React plugin (Next.js and webpack: see
[Frameworks and routers](/docs/frameworks)):

```typescript
// vite.config.ts
import intentUI from "@intent-ui/build-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [intentUI(), react()],
});
```

### Wrap your app

```tsx
// main.tsx
import { IntentUIProvider } from "@intent-ui/react";
import "@intent-ui/react/styles.css";

createRoot(document.getElementById("root")!).render(
  <IntentUIProvider>
    <App />
  </IntentUIProvider>,
);
```

The provider and the handler both default to `/intent-ui/api`. If the server is mounted elsewhere,
or on another domain, pass its URL as `endpoint`.

Run your app, right-click anything on a page, and describe a change: "hide this", "show these as
cards grouped by status", "add a short summary above this table". The change is saved for your
user and comes back on reload.

## Part 3: render with your components

Out of the box, generated UI is drawn with Kumo. To make it look like the rest of your product,
map catalog types to your own components with `defineBindings` and pass them to the provider.
Each binding receives the type's validated props, with data already resolved, and `fireAction()`
for clicks:

```tsx
// intent-ui-components.tsx
import { defineBindings, formatValue } from "@intent-ui/react";
import { Badge, Button, Card } from "./design-system";

export const components = defineBindings({
  Button: ({ props, fireAction }) => (
    <Button
      variant={props.variant === "primary" ? "solid" : "outline"}
      onClick={() => void fireAction()}
    >
      {props.label}
    </Button>
  ),
  Badge: ({ props }) => {
    const text = formatValue(props.text);
    // variantMap picks a variant per value, e.g. { "Failing": "error" }
    const tone = props.variantMap?.[text] ?? props.variant;
    return <Badge color={tone}>{text}</Badge>;
  },
  Stat: ({ props }) => (
    <Card>
      <span className="label">{props.label}</span>
      <strong>{formatValue(props.value, props.format)}</strong>
    </Card>
  ),
});
```

```tsx
// main.tsx
import { components } from "./intent-ui-components";

<IntentUIProvider components={components}>
  <App />
</IntentUIProvider>
```

Now every generated `Button`, `Badge` and `Stat` uses your components, on generated pages and in
changes to your own pages. Types you don't bind keep the Kumo look, so you can start with a few
and add more over time. Your editor autocompletes the type names and each one's props; the
[Component catalog](/docs/components) shows every type live, with its props.

Tables, menus and dialogs draw their own children (columns, items, actions). See
[Your components](/docs/your-components) for how to bind those, how to add component types of your
own that the model can use, and how to drop the Kumo fallback entirely.

## Next steps

- Let users build whole pages: [Generated pages](/docs/generated-pages).
- Mark areas that must not change: [Customizing your pages](/docs/customizing-pages#protected-areas).
- Give generated UI your data: [Data and tools](/docs/data-and-tools).
- Run the server on its own: [Server and client](/docs/server-and-client).
- Before launch: [Running the server](/docs/server) and [Security and privacy](/docs/security).
