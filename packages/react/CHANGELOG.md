# Changelog

## 0.1.0 (unreleased)

First public release. Changes since the scaffold on `sdk-scaffold`:

- `styles.css` applies only inside Intent UI's own elements (`data-intent-ui-root`), with a scoped reset; Intent UI's overlays render in their own container; the site's brand tokens apply there (ADR 0023).

- Your site's own tools (ADR 0020): `tools` on the provider, plus tools the page registers with WebMCP (`webMCP`, on by default). They run in the browser with the page's session; the server calls reads back over a WebSocket, and writes run only from clicks. `useIntentUI().pageTools` lists them.

- The managed API at `https://api.intent-ui.com`: `publishableKey` (and `getToken`, `apiUrl`) on the provider; `createUserToken` in `@intent-ui/server/token` for signed-in users. OAuth callbacks no longer need the session (the user is carried in the OAuth `state`).

- **Breaking:** element ids are hashed (`<component hash>.<n>`) instead of containing source paths; the readable id is in `data-iui-src` in development. Customizations made against the old ids won't re-find their targets.
- **Breaking (server):** `session` is required, and the default mount path is `/intent-ui/api` (the React provider's default too).
- Cross-site request protection, CORS for `allowedOrigins` (run the server as its own Worker), `beforeGenerate` / `onUsage` hooks, and model calls that stop when the client disconnects.
- Provider options for host routers (`navigate`), route patterns (`routes`), auth (`fetch`, `headers`), `canEdit`, `redact` and `onError`; server-rendering safe.
- Your own component types (`defineComponentType`, `defineCatalog`, `bindComponent`), `catalog.only` to limit generated UI to the types you support, and the provider's `fallback` for unbound types.
- When a page's data fails to load, users who can edit see the service's message in place; others see a plain message, and `onError` gets the details. A failed refresh no longer replaces the page's last good data.
- Customizations keep a fingerprint of their target and are re-found after a release shifts ids.
