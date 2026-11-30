# Changelog

All three packages (`@intent-ui/react`, `@intent-ui/server`, `@intent-ui/build-plugin`) are
released together with the same version.

## 0.1.0

The first public release, MIT licensed. The document format (IAP 0.1) and the API may still change
before 1.0.

**Breaking changes from the preview builds**

- The server handler's `session` option is required, and the default mount path is
  `/intent-ui/api` on both the handler and the provider.
- Element ids are hashed (`<hash>.<n>`) instead of containing source paths. Customizations made
  with preview builds won't find their targets.
- `echarts` is a required peer dependency of `@intent-ui/react` (it's still downloaded only when a
  page draws a chart, but bundlers need it installed).

**New**

- Whole-app generation: `<GeneratedPage app basePath="/">` makes everything on screen generated,
  including navigation and a header, in an app shell shared by every page. Ask for navigation in
  ⌘K, or right-click it to change it. Documents made without `app` can be converted from ⌘K.
- App-wide values: a control in the app shell (an account switcher, say) can set a value that
  every page reads and every link keeps, in the URL.
- Brand tokens: map Kumo's tokens to your own CSS variables (dashboard, or the server's
  `brandTokens`). The SDK's stylesheet now applies only to Intent UI's own elements, includes a
  scoped reset, and holds up against your global element styles.
- Design rules: your product's DESIGN.md (page structure, patterns, empty states, voice), in the
  dashboard or as the server's `design` option. Cached with the tool definitions, so it costs
  little per request.
- Your site's tools: pass `tools` to the provider, or register them with WebMCP, and customizations
  read and act on your product's data in the user's browser, with no connections to set up. Writes
  run only from clicks. `connections: "page"` (a dashboard setting on the managed API) keeps
  customizations to your own tools.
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
