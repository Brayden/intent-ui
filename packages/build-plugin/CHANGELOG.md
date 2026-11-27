# Changelog

## 0.1.0 (unreleased)

First public release. Changes since the scaffold on `sdk-scaffold`:

- **Breaking:** element ids are hashed (`<component hash>.<n>`) instead of containing source paths; the readable id is in `data-iui-src` in development. Customizations made against the old ids won't re-find their targets.
- **Breaking (server):** `session` is required, and the default mount path is `/intent-ui/api` (the React provider's default too).
- Cross-site request protection, CORS for `allowedOrigins` (run the server as its own Worker), `beforeGenerate` / `onUsage` hooks, and model calls that stop when the client disconnects.
- Provider options for host routers (`navigate`), route patterns (`routes`), auth (`fetch`, `headers`), `canEdit`, `redact` and `onError`; server-rendering safe.
- Customizations keep a fingerprint of their target and are re-found after a release shifts ids.
