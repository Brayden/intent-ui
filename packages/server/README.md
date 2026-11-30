# @intent-ui/server

Intent UI's API as a Cloudflare Worker handler: generation, data sources, connections and
customizations, stored in Durable Objects. Setup: [../README.md](../README.md).

```ts
import { createIntentUIHandler } from "@intent-ui/server";
export { WorkspaceStore, WorkspaceDirectory, ConnectionsStore } from "@intent-ui/server";

const intentUI = createIntentUIHandler({ session: (request, env) => getUser(request, env) });

export default {
  fetch: async (request, env, ctx) => (await intentUI(request, env, ctx)) ?? app.fetch(request, env, ctx),
};
```

The handler answers requests under `basePath` and returns `null` for everything else.

| Option | |
|---|---|
| `session(request, env)` | **Required.** `{ userId }` for the signed-in user, or `null` (401). Scopes workspaces, connections and customizations. Locally: `() => ({ userId: "dev" })`. |
| `basePath` | Default `"/intent-ui/api"` (the React provider's default `endpoint`). |
| `tools` | Your own API as tools: an array of `Connection`s, or `(request, env, session) => Connection[]`. |
| `allowedOrigins` | Front-end origins other than the Worker's: they get CORS (with credentials) and may make state-changing requests, so the server can run on its own. Same-origin is always allowed; other cross-site writes are refused. |
| `beforeGenerate(context, env)` | Runs before every model-backed request (`context.kind`: compose, page, intent, amend, edit, research). Throw or return a `Response` (e.g. 429) to refuse. |
| `onUsage(usage, context, env)` | Tokens used by each model call, for metering. Runs with `ctx.waitUntil` when you pass `ctx`. |
| `demoData` | Include the demo HR data source. Default false. |

Request bodies must be `application/json`. Model calls stop when the client disconnects (add the
`enable_request_signal` compatibility flag so Workers reports it).

## License

MIT
