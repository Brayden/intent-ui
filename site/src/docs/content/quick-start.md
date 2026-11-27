# Quick start

The fastest way in is the managed API: Intent UI runs the server, and your app only adds a
provider with a publishable key. No Worker or Durable Objects of your own. (Want to run the
server yourself? See [Self-hosting](/docs/self-hosting).)

## 1. Create a project

Sign up in the [dashboard](/dashboard). You get a project with a publishable key (`pk_live_…`).
Then, on the project:

- **Anthropic API key:** paste a key from the [Anthropic Console](https://console.anthropic.com).
  Every generation runs on your own Anthropic account, so it's billed there, under your limits
  and your data terms. We check it with Anthropic, store it encrypted, and never show it again.
- **Allowed origins:** add every origin your app runs on, including your development server,
  e.g. `http://localhost:5173`. Keys are refused everywhere else.

## 2. Install and tag your components

```bash
npm install @intent-ui/react @cloudflare/kumo @phosphor-icons/react
npm install -D @intent-ui/build-plugin
```

The build plugin gives every JSX element a stable id, so users can target any of them:

```typescript
// vite.config.ts
import intentUI from "@intent-ui/build-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [intentUI(), react()],
});
```

Next.js and webpack: see [Frameworks and routers](/docs/frameworks).

## 3. Add the provider

```tsx
// main.tsx
import { IntentUIProvider } from "@intent-ui/react";
import "@intent-ui/react/styles.css";

createRoot(document.getElementById("root")!).render(
  <IntentUIProvider publishableKey="pk_live_…">
    <App />
  </IntentUIProvider>,
);
```

Run your app, right-click anything on a page and describe a change. It's saved for that user and
comes back on reload.

## Who your users are

Every user gets their own pages and changes. Out of the box each browser is an **anonymous**
user, which is enough to try things. For signed-in users, your backend signs a short-lived user
token with the project's **secret key** (create it in the dashboard), and the provider asks for
it with `getToken`:

```typescript
// Your server (Node, Workers, Deno, Bun…)
import { createUserToken } from "@intent-ui/server/token";

app.post("/intent-ui-token", requireUser, async (req, res) => {
  res.send(await createUserToken({ secretKey: process.env.INTENT_UI_SECRET_KEY!, userId: req.user.id }));
});
```

```tsx
// Your app
<IntentUIProvider
  publishableKey="pk_live_…"
  getToken={async () => (await fetch("/intent-ui-token", { method: "POST" })).text()}
>
```

Return `null` from `getToken` when no one is signed in. Once your app signs users in, turn off
**Allow anonymous users** in the dashboard, so only your users can use the key.

> [!NOTE]
> The publishable key is meant to be public: it only works from your allowed origins, which
> browsers report truthfully. What protects your users' data is the user token, which only your
> secret key can sign. Keep the secret key on your server.

## Render with your components

Generated UI is drawn with Kumo until you map catalog types to your own components:

```tsx
import { defineBindings, formatValue } from "@intent-ui/react";

const components = defineBindings({
  Button: ({ props, fireAction }) => <MyButton onClick={() => void fireAction()}>{props.label}</MyButton>,
  Badge: ({ props }) => <MyBadge tone={props.variant}>{formatValue(props.text)}</MyBadge>,
});

<IntentUIProvider publishableKey="pk_live_…" components={components}>
```

See [Your components](/docs/your-components) for tables, menus and dialogs, and for using only
your own components.

## What the managed API includes

- Generated pages, changes to your pages, intents, and the services users connect (GitHub,
  Linear, Cloudflare, any remote MCP server), stored per user and per project.
- Generation on your Anthropic key, with the model you choose (default `claude-opus-5-5`) and a
  daily generation limit you set as a guard on your bill (200 to start). **Usage** shows
  generations and tokens per day. Loading and refreshing pages don't call the model.
- Not yet: your own API as tools, and your own component types (both need the server to know
  about them). For those, [self-host](/docs/self-hosting) for now.

## Next steps

- Let users build whole pages: [Generated pages](/docs/generated-pages).
- Mark areas that must not change: [Customizing your pages](/docs/customizing-pages#protected-areas).
- Before launch: [Security and privacy](/docs/security).
