# ADR 0020: The page's own tools (WebMCP), run in the browser

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-27 |
| **Refines** | RFC 0001 §9.4 (WebMCP), ADR 0014 (gatekeeper), ADR 0019 (managed API) |

## Context

A product that embeds the SDK (say, a cloud dashboard) already has an API its pages call with the
user's session. Today its users can only build from connections they add themselves (GitHub,
Linear, the web), which the server calls with stored credentials from shared IP addresses. The
product often wants the opposite: customizations built only from its own data, without sending
users to a connections dialog, and without handing its credentials to us.

[WebMCP](https://developer.chrome.com/docs/ai/webmcp/imperative-api) lets a page register tools
(`document.modelContext.registerTool`) with a name, description, input and output schemas,
annotations (`readOnlyHint`, `consequentialHint`, …) and an `execute` function. Script on the same
page can list them (`getTools`) and run them (`executeTool`). Our provider runs on that page. It's a
Chrome origin trial for now.

## Decision

**Page tools.** The provider collects the page's tools from two places: WebMCP (when
`document.modelContext` exists, following `toolchange`), and a `tools` prop with the same shape,
so it works in every browser. They form one connection with the id `page`, named after the site's
host. They're the product's own tools, so all of them are on.

**They run in the browser, called through the server.** Everything that needs data runs on the
server: generation and its dry runs, `inspect_tool`, page loads, snapshots, host customizations.
Rather than splitting each of those in two, the server calls page tools back through the browser:

1. When the page has tools, the SDK asks for a session (`POST /api/page/session`), which returns a
   session id and a single-use ticket.
2. It opens a WebSocket to `/api/page/socket?ticket=…`. The ticket names the user (like OAuth
   `state`, ADR 0019), so no headers are needed. The socket is held by that user's
   `ConnectionsStore` Durable Object with the hibernation API, so an idle tab costs nothing.
3. Over the socket the SDK sends the tools' descriptions (and again whenever they change). Every
   API request carries `x-intent-ui-page: <session>`; the registry then adds the `page`
   connection, and each call is sent over the socket (`call` → `result`), with a 30-second limit.
4. Requests made while the socket connects wait for it (up to a few seconds).

So the gatekeeper, dry runs, snapshots and every route work unchanged; calls leave from the
user's browser with the user's own session, never from our servers' addresses; and no product
credentials reach us.

**Reads over the socket, writes only from clicks.** The browser runs a tool asked for over the
socket only if it's read-only (`readOnlyHint: true`, or no hint and a read-like name, the same
rule as ADR 0014, in shared code). A write runs only when the user clicks an action in the page:
the action calls the tool in the browser directly, and a `consequentialHint` or `destructiveHint`
tool asks the user first. A compromised server or model therefore can't make the page write.

**The product can be the only source.** A server option `connections: "page"` (a project setting
on the managed API) turns off everything else: the user's own connections and their routes, web
fetch, web search and research, and demo data. Generation is told so, and the settings dialog
hides Connections (`GET /api/capabilities`). It's enforced on the server, not just hidden.

## Consequences

- A product exposes its data to customizations by registering WebMCP tools (or passing `tools`),
  and its users never configure a connection.
- Data from page tools passes through our server (as all source data does: dry runs and
  snapshots); it isn't stored anywhere new.
- Page tools need an open tab: a page load or generation without the socket fails those sources
  with "This page isn't connected". Background or scheduled refreshes can't use them.
- A page's tools are per tab. A saved page that uses them works wherever the same product exposes
  the same tools; elsewhere its sources fail like any missing connection.
- Not yet: tools from other origins (WebMCP `fromOrigins` with an iframe's `allow="tools"`),
  logging page tool calls in the activity log, per-tool switches for page tools.
