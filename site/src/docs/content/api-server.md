# @intent-ui/server

```bash
npm install @intent-ui/server
```

One ES module for Cloudflare Workers with its dependencies bundled. Needs the `nodejs_compat`
compatibility flag; `enable_request_signal` is recommended.

## createIntentUIHandler(options)

Returns `(request, env, ctx?) => Promise<Response | null>`: a response for requests under the base
path, `null` for everything else.

| Option | Type | |
|---|---|---|
| `session` | `(request, env) => Session \| null \| Promise<…>` | **Required.** The signed-in user, `{ userId }`, or `null` (401). |
| `basePath` | `string` | Where it answers. Default `"/intent-ui/api"`. |
| `tools` | `Connection[] \| (request, env, session) => Connection[] \| Promise<…>` | Your API as tools. |
| `allowedOrigins` | `string[]` | Front-end origins other than the Worker's: they get CORS (with credentials) and may make state-changing requests. |
| `beforeGenerate` | `(context, env) => void \| Response \| Promise<…>` | Runs before model-backed requests; throw or return a `Response` to refuse. |
| `onUsage` | `(usage, context, env) => void \| Promise<void>` | Tokens used by each model call. |
| `catalog` | `CatalogConfig` | Your own component types for the model to use, and `only` the types new UI may use. Same as the provider's. |
| `connections` | `"all" \| "page"` | `"page"`: only the page's tools and your `tools`; no user connections, web or research. Default `"all"`. |
| `brandTokens` | `Record<string, string>` | Kumo tokens mapped to your CSS variables, e.g. `{ "--color-kumo-brand": "--acme-purple" }`. See [Your brand](/docs/brand). |
| `design` | `string` | Your design rules (DESIGN.md) as Markdown, followed in everything generated. See [Design rules](/docs/design-rules). |
| `demoData` | `boolean` | Include a demo HR data source. Default `false`. |

## @intent-ui/server/token

For the managed API, on your own server (any runtime with Web Crypto: Node 18+, Workers, Deno,
Bun). It doesn't include the Worker handler.

```typescript
import { createUserToken } from "@intent-ui/server/token";

await createUserToken({ secretKey: "sk_live_…", userId: "user-42", expiresIn: 900 });
```

Returns a short-lived token (HS256 JWT) for the provider's `getToken`. `verifyUserToken(token,
secretKey)` checks one.

## Types

```typescript
type Session = { userId: string };

type GenerationKind = "compose" | "page" | "intent" | "amend" | "edit" | "research";
type GenerationContext = { kind: GenerationKind; userId: string; request: Request };
type ModelUsage = { model: string; inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number };

interface Connection {
  id: string;
  name: string;
  tools: ToolInfo[];
  disabled?: string[]; // tools that exist but are turned off (for clearer errors)
  call(tool: string, args: Record<string, unknown>): Promise<unknown>;
}

type ToolInfo = {
  connection: string; // the Connection's id
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema
  readOnly: boolean; // reads can feed page data; writes only run from a click
  destructive?: boolean; // ask the user to confirm each call
};
```

## Durable Objects

Export these from your Worker's entry and bind them (see [Self-hosting](/docs/self-hosting#mount-the-handler)):
`WorkspaceStore` (`WORKSPACES`), `WorkspaceDirectory` (`DIRECTORY`), `ConnectionsStore`
(`CONNECTIONS`).

## Bindings and secrets

| Name | |
|---|---|
| `ANTHROPIC_API_KEY` | Secret. Required for generation. |
| `ANTHROPIC_MODEL` | Optional. Default `claude-opus-5-5`. |
| `WORKSPACES`, `DIRECTORY`, `CONNECTIONS` | The Durable Object namespaces. |

## Requests

The React package is the only client you need, but for reference, the handler answers (under its
base path):

| Method and path | |
|---|---|
| `GET /health` | `{ ok: true }` |
| `GET, POST /workspaces`, `GET, PUT, DELETE /workspaces/:id` | The user's documents. |
| `POST /workspaces/:id/compose` | Build or change a page (`compose`; streams with `Accept: text/event-stream`). |
| `POST /workspaces/:id/pages` | Generate a page for an intent (`page`). |
| `POST /workspaces/:id/data` | Load a page's data. |
| `POST /workspaces/:id/changes`, `GET /workspaces/:id/document` | Apply a change, export the document. |
| `POST /intents/materialize`, `POST /intents/amend` | Generate an intent's UI (`intent`), change part of a page (`amend`). |
| `GET, PUT /host/patches`, `POST /host/edit`, `POST /host/data` | Customizations of your pages (`edit`). |
| `POST /tools/call` | Run a write tool from a user's click. |
| `/connections/…` | The user's connected services (refused with `connections: "page"`). |
| `GET /capabilities` | What the client may offer and the brand: `{ connections: "all" \| "page", brandTokens }`. |
| `POST /page/session`, `GET /page/socket` | A tab's page tools: a session, then its WebSocket (the `ConnectionsStore` holds it). |

Request bodies are JSON (`content-type: application/json`); errors are `{ error, details? }` with
a matching status.
