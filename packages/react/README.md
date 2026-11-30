# @intent-ui/react

The React side of Intent UI. Setup: [../README.md](../README.md). Using your own components for
generated UI: [BINDINGS.md](BINDINGS.md).

Exports `IntentUIProvider`, `useIntentUI`, `GeneratedPage`, `Protected` (`isProtected`,
`protectedReason`), `IntentUISettings`, `defineBindings`, `matchesRoute`, `formatValue`, and the
attribute names (`ID_ATTRIBUTE`, `PROTECTED_ATTRIBUTE`, `STATE_ATTRIBUTE`).

The module is client-only (`"use client"`) and safe to render on the server: browser-only work
runs in effects. Peer dependencies: React 18 or 19, `@cloudflare/kumo`, `@phosphor-icons/react` and `echarts`.
ECharts is downloaded only when a generated page draws a chart, but bundlers need it installed to
build your app.

## License

MIT
