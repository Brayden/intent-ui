# Changelog

All three packages (`@intent-ui/react`, `@intent-ui/server`, `@intent-ui/build-plugin`) are
released together with the same version.

## 0.1.0

The first public release.

**Breaking changes from the preview builds**

- The server handler's `session` option is required, and the default mount path is
  `/intent-ui/api` on both the handler and the provider.
- Element ids are hashed (`<hash>.<n>`) instead of containing source paths. Customizations made
  with preview builds won't find their targets.

**New**

- The managed API: create a project in the dashboard, add your Anthropic API key, and pass
  `publishableKey` to the provider; no server of your own. Users are anonymous per browser, or signed in with `getToken` and
  `createUserToken` from `@intent-ui/server/token`.

- Server: cross-site request protection, `allowedOrigins` with CORS for front ends on other
  domains (the server can run as its own Worker), `beforeGenerate` and `onUsage` for limits and
  metering, and model calls that stop when the browser disconnects.
- Provider: `navigate`, `routes`, `fetch` and `headers`, `canEdit`, `redact` and `onError`.
  Server rendering is supported.
- Customizations remember what their target looked like and are re-found after a release shifts
  ids.
- A catalog of 66 component types, including charts, inputs bound to the URL, and layout.
- Your own component types (`defineComponentType`), a catalog limited to the types you support
  (`only`), and `fallback` for types you didn't bind, so generated UI can use only your design
  system.
