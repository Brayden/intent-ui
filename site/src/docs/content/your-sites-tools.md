# Your site's tools

Let customizations read and act on your product's own data, with no connections for your users to
set up. Your page exposes tools in the browser; Intent UI uses them to build and fill pages. They
run in your users' browsers, signed in as them, so no credentials ever reach Intent UI.

## Expose tools

Pass `tools` to the provider. Each tool has a name, a description for the model, JSON Schemas for
its input and output, and an `execute` function that calls your API like the rest of your page does:

```tsx
import { IntentUIProvider, type PageToolDefinition } from "@intent-ui/react";

const tools: PageToolDefinition[] = [
  {
    name: "list_workers",
    description: "The account's Workers, with status and errors over the last 24 hours.",
    inputSchema: {
      type: "object",
      properties: { status: { type: "string", enum: ["Healthy", "Degraded"] } },
    },
    outputSchema: {
      type: "object",
      properties: { workers: { type: "array", items: { type: "object" } } },
    },
    annotations: { readOnlyHint: true },
    execute: ({ status = "" }) =>
      fetch(`/api/workers?status=${status}`).then((r) => r.json()),
  },
  {
    name: "restart_worker",
    description: "Restarts a Worker. Its requests fail for a few seconds.",
    inputSchema: {
      type: "object",
      properties: { name: { type: "string" } },
      required: ["name"],
    },
    annotations: { consequentialHint: true },
    execute: ({ name }) =>
      fetch(`/api/workers/${name}/restart`, { method: "POST" }).then((r) => r.json()),
  },
];

<IntentUIProvider publishableKey="pk_live_…" tools={tools}>
  <App />
</IntentUIProvider>;
```

Now "show my degraded Workers with a restart button" builds a table from `list_workers` and a button
that calls `restart_worker`.

- **Reads** (`readOnlyHint: true`, or a read-like name such as `list_…`, `get_…`) can feed page data.
- **Writes** run only when the user clicks something in a generated page, never while building or
  loading. `consequentialHint` or `destructiveHint` asks the user first.
- **`outputSchema`** is optional, but it lets the model write data sources without trying the tool first.
- Results are plain JSON. MCP-style results (`structuredContent`, or JSON in text content) are unwrapped.

## WebMCP

If your page registers tools with [WebMCP](https://developer.chrome.com/docs/ai/webmcp/imperative-api)
(`document.modelContext.registerTool`), the provider picks them up too, and follows changes. It's a
Chrome origin trial for now, so pass `tools` as well for other browsers; a tool in `tools` wins over
a WebMCP tool with the same name. Turn discovery off with `webMCP={false}`.

```ts
document.modelContext?.registerTool({
  name: "list_zones",
  description: "The account's zones",
  inputSchema: { type: "object" },
  annotations: { readOnlyHint: true },
  execute: () => fetch("/api/zones").then((r) => r.json()),
});
```

## How it works

Building a page, trying its data, and loading it all happen on the Intent UI server. When the page
has tools, the provider opens a WebSocket to the server and describes them; whenever the server needs
data from one, it asks the page, which runs it and sends back the result:

1. The provider asks for a session and opens the socket with a single-use ticket.
2. Every request from that tab names the session, so the model sees your tools as the `page` connection.
3. The server sends read calls over the socket; the page runs them and answers (30 seconds at most).

The page refuses anything but reads over the socket, so neither the server nor the model can make it
change something. A tab's tools exist only while it's open: data from them loads with the page, not
in the background.

## Only your tools

To keep customizations to your own data, turn off everything else:

- **Managed API:** in the dashboard, under **Data**, turn on **Only use this site's own tools**.
- **Self-hosted:** `createIntentUIHandler({ connections: "page", … })`.

Users then can't add their own connections (GitHub, Linear, …), web search and fetching are off,
and the settings dialog lists only your site's tools. The server enforces it, not just the UI.
