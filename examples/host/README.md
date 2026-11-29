# Example host: Acme Cloud

A small stand-in for an existing product that adopts Intent UI through the SDK
(`packages/react`, `packages/build-plugin`). It shows:

- **Customizing the host's own pages:** right-click anything on Overview or Workers and describe a
  change. Try "hide this" on the Getting started banner, or select the Workers table ("Larger
  area" in the prompt walks up to it) and ask "show these as cards grouped by status". Replaced UI
  reads the original's live content, so it follows the host's data. With a data source connected
  in settings (e.g. Cloudflare), right-click the Workers card and ask "add a table listing my
  Cloudflare Workers". Right-click a customization
  to revise or remove it. Changes are saved through the Intent UI Worker.
- **Protected areas:** Billing is wrapped in `<Protected>`; right-clicking it explains it can't be
  changed.
- **Generated views:** "New view" in the sidebar opens a `<GeneratedPage>`. Press ⌘K and describe
  what you want; it's saved and listed under "Your views".
- **Settings:** "Intent UI settings" in the header: connect MCP servers, and list or remove this
  page's customizations.
- **The master switch:** the "Customizations" switch in the header, or `?intent-ui=off` in the URL,
  shows the host exactly as it ships.
- **Tagged host UI:** the Vite plugin adds `data-iui-id` to the host's elements (inspect them).
  Shift+right-click keeps the browser's menu.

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

The header says **Intent UI: managed API** when it's using the key from `.env.local`
(`VITE_INTENT_UI_PUBLISHABLE_KEY`, `VITE_INTENT_UI_API_URL`); see `.env.example`. Usage shows up
in the dashboard at http://localhost:5175/dashboard. Delete `.env.local` to go back to the
self-hosted Worker. Generated views are listed per mode, since each mode has its own server.

The publishable key goes in `.env.local`, not `.dev.vars`: `.dev.vars` holds a Worker's secrets,
and the key is used by the browser (it's meant to be public, and only works from allowed origins).

OAuth connections return to the page you started from on either setup.

## Cloudflare's API as Acme's own tools

Acme exposes its own data to Intent UI as page tools (`src/tools.ts`, ADR 0020). It can also
expose all of the Cloudflare API, through Cloudflare's API MCP server (code mode), the way a real
cloud dashboard would: Acme's server holds the Cloudflare tokens and calls Cloudflare; the page
offers the tools and runs them by calling Acme's server. Tokens never reach the browser, and it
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

How it's built: `cloudflare/bridge.ts` maps Cloudflare's tools to Acme's (reads with the read token,
`execute` split into a read and a write tool), `cloudflare/vitePlugin.ts` serves them from the dev
server (`/acme-api/cloudflare/*`), and `src/cloudflare.ts` turns them into page tools.
