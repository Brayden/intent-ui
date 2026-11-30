# Running the server

`createIntentUIHandler` returns a fetch handler for your Worker. It answers requests under its base
path and returns `null` for everything else.

```typescript
const intentUI = createIntentUIHandler({ session, tools, beforeGenerate, onUsage });

export default {
  async fetch(request, env, ctx) {
    return (await intentUI(request, env, ctx)) ?? yourApp.fetch(request, env, ctx);
  },
};
```

Pass `ctx` so work that runs after the response (like `onUsage`) completes.

## Sessions

`session` is required. It reads your own session and returns the user, or `null` (401). Every
user's generated pages, customizations and connections are stored separately, keyed by `userId`.

```typescript
// A session cookie checked against your auth service
session: async (request, env) => {
  const user = await env.AUTH.verify(request.headers.get("cookie") ?? "");
  return user ? { userId: user.id } : null;
},

// A bearer token (the provider's `headers` option sends it)
session: async (request, env) => {
  const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const claims = token ? await verifyJwt(token, env.JWT_SECRET) : null;
  return claims ? { userId: claims.sub } : null;
},
```

Use a stable id (not an email address that can change), and namespace it if several of your
products share one Worker.

## Limits and metering

Generation calls the model, so it costs money. Requests that can call it carry a `kind`:
`compose` (⌘K on a generated page), `page` (an intent that opens a page), `intent` (an intent's
dialog), `amend` (a change on a generated page), `edit` (a change on one of your pages) and
`research` (refreshing web research). Everything else, including loading and refreshing pages,
never calls the model.

`beforeGenerate` runs before each of those. Throw, or return a `Response`, to refuse:

```typescript
beforeGenerate: async ({ kind, userId }, env) => {
  const { success } = await env.GENERATION_LIMITER.limit({ key: userId }); // Workers rate limiting binding
  if (!success) return Response.json({ error: "You've made a lot of changes. Try again in a minute." }, { status: 429 });
},
```

`onUsage` reports the tokens each model call used (a request can make several: tool calls,
repairs):

```typescript
onUsage: async (usage, { kind, userId }, env) => {
  env.ANALYTICS.writeDataPoint({
    blobs: [userId, kind, usage.model],
    doubles: [usage.inputTokens, usage.outputTokens, usage.cacheReadTokens, usage.cacheWriteTokens],
  });
},
```

When the browser disconnects (the user closes the tab mid-generation), the model call is stopped.
Add the `enable_request_signal` compatibility flag so Workers reports disconnects.

## Model

Generation uses `ANTHROPIC_API_KEY` (a secret) and the model in `ANTHROPIC_MODEL`, which defaults
to `claude-opus-5-5`. Prompts are cached, so repeated requests mostly pay for cached input.

## Other origins

State-changing requests must come from the same origin as the Worker, or one you list in
`allowedOrigins`. Listed origins also get CORS, so a front end on another domain can call the
server directly:

```typescript
createIntentUIHandler({ session, allowedOrigins: ["https://app.example.com"] });
```

See [Server and client](/docs/server-and-client) for running the server as its own Worker.

## Storage

Everything is stored in three Durable Object classes (SQLite-backed), which you export from your
Worker and bind:

| Binding | Class | Holds |
|---|---|---|
| `WORKSPACES` | `WorkspaceStore` | One per generated document (its pages, sources, templates and version history), plus one per user for their customizations of your pages. |
| `DIRECTORY` | `WorkspaceDirectory` | One per user: the list of their documents. |
| `CONNECTIONS` | `ConnectionsStore` | One per user: their connected services, credentials, tool settings and activity. |

## Base path

The handler and the provider both default to `/intent-ui/api`. To mount it elsewhere, pass the same
path to both: `basePath` on the handler, `endpoint` on the provider.
