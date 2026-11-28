# Data and tools

Generated UI gets its data from **tools**: functions with a name, a description and a JSON input
schema, which the model can call to look at data while it builds, and which a page's sources call
every time it loads. Tools come from three places: your page, in the browser (see
[Your site's tools](/docs/your-sites-tools)); your own API, on the server; and services each user
connects.

## Your API as tools (server)

Pass `tools` to the server handler. A tool belongs to a **connection**: an id and name, the tools'
descriptions, and a `call` function that runs one.

```typescript
import { createIntentUIHandler, type Connection } from "@intent-ui/server";

function acmeApi(userId: string, env: Env): Connection {
  return {
    id: "acme",
    name: "Acme",
    tools: [
      {
        connection: "acme",
        name: "list_projects",
        description: "The user's projects: id, name, status, owner, updatedAt.",
        inputSchema: { type: "object", properties: { status: { type: "string", enum: ["active", "archived"] } } },
        readOnly: true,
      },
      {
        connection: "acme",
        name: "archive_project",
        description: "Archive one project by id.",
        inputSchema: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
        readOnly: false,
        destructive: true,
      },
    ],
    async call(tool, args) {
      if (tool === "list_projects") return env.API.listProjects(userId, args);
      if (tool === "archive_project") return env.API.archiveProject(userId, String(args.id));
      throw new Error(`Unknown tool ${tool}`);
    },
  };
}

const intentUI = createIntentUIHandler({
  session: getSession,
  tools: (request, env, session) => [acmeApi(session.userId, env)],
});
```

Tools are created per request, with the signed-in user, so `call` only ever sees that user's data.
Return plain JSON. Good descriptions matter: they're what the model reads to choose a tool and
understand its result.

## Reads and writes

- **Read-only tools** (`readOnly: true`) can feed a page's data. They run when a page loads, and
  the model may call them while building to look at real data.
- **Write tools** never run on load or while building. They run only when a user clicks something
  that calls them (a form's submit, a "Archive" menu item), through `/intent-ui/api/tools/call`.
- **Destructive tools** (`destructive: true`) also ask the user to confirm each call.

After a write succeeds, the page reloads the sources that read from the same connection.

## Services your users connect

From the settings dialog (`openSettings()`), each user can connect their own services: GitHub,
Linear and Cloudflare are presets, and any remote MCP server works by URL. They sign in with OAuth
or paste a token. Credentials are stored server-side in that user's storage and never reach the
browser or the model.

Every connected service goes through the same gatekeeper as your tools:

- Each connection has an access level, chosen when connecting: **Read only** (the default; only
  read scopes are requested, and every tool is treated as a read) or **Read & write**.
- Read tools are on by default; write tools are off until the user turns them on, per tool.
- Every call is logged per connection, with its result and latency, in the settings dialog.

## Sources: data that stays live

The model doesn't paste data into a page. It declares **sources** that call tools, and a **view**
for each block that shapes the results into exactly what the block shows:

```jsonc
"sources": {
  "projects": { "kind": "tool", "id": "projects", "connection": "acme", "tool": "list_projects", "args": { "status": "active" }, "normalize": "$", … }
},
"blocks": {
  "summary": { "inputs": { "p": "projects" }, "view": { "expr": "{ \"active\": $count($p) }" }, … }
}
```

Views are [JSONata](https://jsonata.org) expressions. Sources can use the page's URL params
(`$route.range`), so a select or a search box that changes the URL also changes what loads.

Other kinds of source: **local** (static data the model wrote, e.g. a mapping between systems) and
**research** (facts extracted from web pages, with the recipe to refresh them on request).

## Data in customizations of your pages

A block added to one of your pages can read the target element's live content as `$host`: a
table's columns and rows, a list's items, or its text. That's how "show these as cards" works
without any API: the cards follow your table as it updates. Those blocks can also declare their own
sources, which run through the gatekeeper like any page's.
