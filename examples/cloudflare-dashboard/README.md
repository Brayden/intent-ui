# Cloudflare dashboard, built by describing it

A starter for [Intent UI](https://intent-ui.com): a Cloudflare dashboard that starts as a blank
page. Describe what you want ("a dashboard with a sidebar: Overview, Workers, Zones, D1") and it's
built from your real Cloudflare account. Right-click anything to change it. Every part of the
screen, navigation included, is generated and editable.

It's a Vite + React app with a Cloudflare Worker, so the same code runs locally and deployed.

## What you need

- An **Intent UI project** ([dashboard](https://intent-ui.com/dashboard)): its publishable key,
  your Anthropic API key added to the project, and `http://localhost:5173` in **Allowed origins**.
- A **read-only Cloudflare API token**: [dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)
  → Create Token → **Read all resources** template. It's what keeps page data read-only.
- Optionally, a second token that can change things, for buttons you click (Workers Scripts:
  Edit, Cache Purge…). Each run asks you to confirm first.

## Run it

```sh
npx degit Brayden/intent-ui/examples/cloudflare-dashboard my-dashboard
cd my-dashboard
npm install
cp .env.example .env              # VITE_INTENT_UI_PUBLISHABLE_KEY=pk_live_…
cp .dev.vars.example .dev.vars    # CLOUDFLARE_API_TOKEN=… (and the optional ones)
npm run dev
```

Open http://localhost:5173 and describe your dashboard. Try:

- "A Cloudflare dashboard with a sidebar: Overview, Workers, Zones, D1."
- "On Overview, show how many Workers, zones and D1 databases I have, and list the newest Workers."
- Right-click the sidebar: "add an account switcher at the top, and load every page for the
  chosen account."
- With a write token (Cache Purge), right-click a zones table: "add a button to each row that
  purges that zone's cache."

The button in the bottom-left corner opens Intent UI's settings, or starts over with a blank site.

## How it works

| Piece | What it does |
|---|---|
| `src/App.tsx` | `<IntentUIProvider>` with your publishable key and the site's tools, and one `<GeneratedPage app>` that is the whole screen. |
| `src/cloudflareTools.ts` | Fetches the tool list from the Worker and offers it to Intent UI as the page's own tools (and to WebMCP, where the browser has it). Running a tool calls the Worker. |
| `worker/index.ts` | `GET /api/cloudflare/tools` and `POST /api/cloudflare/call`. Your tokens live here, as secrets: they never reach the browser. |
| `worker/bridge.ts` | Maps [Cloudflare's API MCP server](https://mcp.cloudflare.com) (code mode) to the site's tools: `cloudflare_search` finds endpoints, `cloudflare_query` reads with the read-only token (page data), `cloudflare_execute` writes with the write token (only from a click). |
| `worker/args.ts` | Fills in your default account, and passes values from the page (a form's fields, the clicked row) into the code as data, never as code. |
| `worker/access.ts` | Lets only Cloudflare Access–authenticated requests use the tools once deployed. |

Generation runs on the Intent UI managed API with your Anthropic key. To build its pages, Intent
UI reads samples of the data your tools return, and those samples are sent to Anthropic.

## Deploy

The deployed site acts on your Cloudflare account with your tokens, so it must not be public. It
only serves its tools behind [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/applications/configure-apps/self-hosted-public-app/):

1. Deploy once: `npm run deploy`. Note the URL (`https://intent-ui-cloudflare-dashboard.<you>.workers.dev`,
   or add a custom domain).
2. In **Zero Trust → Access → Applications**, add a self-hosted application for that hostname,
   with a policy that allows only you (or your team). Copy its **Application Audience (AUD) tag**.
3. Add the secrets and redeploy:

   ```sh
   npx wrangler secret put CLOUDFLARE_API_TOKEN
   npx wrangler secret put CLOUDFLARE_WRITE_TOKEN    # optional
   npx wrangler secret put CLOUDFLARE_ACCOUNT_ID     # optional
   npx wrangler secret put ACCESS_TEAM_DOMAIN        # e.g. acme.cloudflareaccess.com
   npx wrangler secret put ACCESS_AUD                # the AUD tag
   npm run deploy
   ```

4. Add the deployed origin to your Intent UI project's **Allowed origins**.

Without Access configured, the deployed Worker refuses every tool call (locally, `localhost`
needs nothing).

## Make it yours

- **Your components:** map catalog types to your design system in `src/bindings.tsx`.
- **Your brand:** set brand tokens and design rules in the Intent UI dashboard's Design tab.
- **Your own API:** add tools next to the Cloudflare ones (see [Your site's tools](https://intent-ui.com/docs/your-sites-tools)).
- **Signed-in users:** each browser is an anonymous user here. See
  [Who your users are](https://intent-ui.com/docs/quick-start#who-your-users-are).
