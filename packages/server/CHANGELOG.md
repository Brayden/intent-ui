# Changelog

## 0.1.0 (unreleased)

First public release. Changes since the scaffold on `sdk-scaffold`:

- `brandTokens`: Kumo tokens mapped to the host's CSS variables, served from `GET /capabilities` (ADR 0023).

- `design`: your product's design rules (a DESIGN.md), in every generation as a cached system block (ADR 0022).

- Page tools (ADR 0020): `POST /page/session` and `GET /page/socket` (held by `ConnectionsStore`, no new bindings), `GET /capabilities`, and the `connections: "page"` option to allow only the page's and your own tools.

- The managed API: `publishableKey` (and `getToken`, `apiUrl`) on the provider; `createUserToken` in `@intent-ui/server/token` for signed-in users. OAuth callbacks no longer need the session (the user is carried in the OAuth `state`).

- **Breaking:** element ids are hashed (`<component hash>.<n>`) instead of containing source paths; the readable id is in `data-iui-src` in development. Customizations made against the old ids won't re-find their targets.
- **Breaking (server):** `session` is required, and the default mount path is `/intent-ui/api` (the React provider's default too).
- Cross-site request protection, CORS for `allowedOrigins` (run the server as its own Worker), `beforeGenerate` / `onUsage` hooks, and model calls that stop when the client disconnects.
- Provider options for host routers (`navigate`), route patterns (`routes`), auth (`fetch`, `headers`), `canEdit`, `redact` and `onError`; server-rendering safe.
- Your own component types (`defineComponentType`, `defineCatalog`, `bindComponent`), `catalog.only` to limit generated UI to the types you support, and the provider's `fallback` for unbound types.
- Customizations keep a fingerprint of their target and are re-found after a release shifts ids.
