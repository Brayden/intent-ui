# Example host: a blank-slate site

A site that starts empty and is built entirely with Intent UI through the SDK (`packages/react`),
on the site's own tools: Cloudflare's API (see below). Everything on screen, navigation and header
included, is one generated app (`<GeneratedPage app basePath="/">`, ADR 0024). It shows:

- **Building from nothing:** describe what you want ("a Cloudflare dashboard with a sidebar:
  Overview, Workers, Zones"). The navigation goes in the app shell, shared by every page; each
  section is built the first time you open it.
- **Changing anything:** right-click any part (the sidebar, a table, a heading) and describe the
  change, or press ⌘⇧K.
- **Master controls:** the button in the bottom-left corner opens Intent UI's settings (connections,
  this site's tools) or starts over (deletes the whole site).
- **Bindings:** generated badges use the site's own `StatusPill`, and tables sit in a Kumo
  `LayerCard` (`src/bindings.tsx`).

The site's document id is kept in the browser (`src/siteDocument.ts`); a real product would store
it on its backend, per user or one for everyone.

## Run it

From the repo root, in two terminals:

```sh
npm run dev           # the Intent UI app + Worker on http://localhost:5173 (needs .dev.vars)
npm run dev:example   # this host on http://localhost:5174 (proxies /api to 5173); or `npm run dev` in examples/host
```

Open http://localhost:5174.

## Run it against the managed API

The same example can use the hosted version, with only a publishable key, as a customer would:

```sh
cp site/.dev.vars.example site/.dev.vars   # set PROJECT_SECRETS_KEY (encrypts projects' Anthropic keys)
npm --prefix site install                  # once
npm run dev:site                           # the site: dashboard + managed API on http://localhost:5175
npm run setup:managed-example              # dev account + project with your Anthropic key (from .dev.vars),
                                           # allows :5174, writes examples/host/.env.local
npm run dev:example                        # this host on http://localhost:5174
```

It uses the managed API when `.env.local` has a publishable key
(`VITE_INTENT_UI_PUBLISHABLE_KEY`, `VITE_INTENT_UI_API_URL`); see `.env.example`. Usage shows up
in the dashboard at http://localhost:5175/dashboard. Delete `.env.local` to go back to the
self-hosted Worker. Each mode has its own server, so its own site.

The publishable key goes in `.env.local`, not `.dev.vars`: `.dev.vars` holds a Worker's secrets,
and the key is used by the browser (it's meant to be public, and only works from allowed origins).

OAuth connections return to the page you started from on either setup.

## Cloudflare's API as the site's own tools

The site's data is all of the Cloudflare API, offered to Intent UI as page tools (ADR 0020)
through Cloudflare's API MCP server (code mode), the way a real cloud dashboard would: the site's
server holds the Cloudflare tokens and calls Cloudflare; the page offers the tools and runs them by
calling the site's server. Tokens never reach the browser, and it
works with "Only use this site's own tools" on.

1. Create a **read-only** API token: dash.cloudflare.com → My Profile → API Tokens → Create Token →
   "Read all resources" (scoped to your account). It's what keeps page data read-only.
2. Optionally create a second token that can change things, for actions you click (for example
   Workers Scripts: Edit, Cache Purge).
3. Add them to `examples/host/.env.local`, then restart `npm run dev` in `examples/host`:

   ```sh
   CLOUDFLARE_API_TOKEN=…        # read-only
   CLOUDFLARE_WRITE_TOKEN=…      # optional
   CLOUDFLARE_ACCOUNT_ID=…       # optional, helps the model build API paths
   ```

Intent UI settings → "This site" then lists:

| Tool | Token | Used for |
|---|---|---|
| `cloudflare_search` | read | Finding API endpoints in Cloudflare's OpenAPI spec |
| `cloudflare_docs` | read | Cloudflare's docs (if the server offers it) |
| `cloudflare_query` | read | Page data: code run against the API, read-only |
| `cloudflare_execute` | write | Actions, only from a click, confirmed first (only with a write token) |

Try: "a table of my Workers with when each was last deployed", "my zones with their plan", or
"add a Purge cache button to each zone" (with a write token).

Page values (a form's fields, the clicked item, route values) reach the code as data: they're
passed next to `code` and the bridge hands them to it as its parameter (`async (input) => …`), so a
"Create D1 database" form can send what the user typed without it ever becoming part of the code.

How it's built: the bridge is the one from the
[Cloudflare dashboard template](../cloudflare-dashboard) (`examples/cloudflare-dashboard/worker/bridge.ts`
and `args.ts`), which maps Cloudflare's tools to the site's (reads with the read token, `execute`
split into a read and a write tool). Here `cloudflare/vitePlugin.ts` serves it from the dev server
(`/acme-api/cloudflare/*`) and `src/cloudflare.ts` turns it into page tools. The template serves it
from a Worker instead, so it can be deployed.
