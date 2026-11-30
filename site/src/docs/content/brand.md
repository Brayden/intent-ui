# Your brand

Intent UI draws generated UI with [Kumo](https://kumo-ui.com), styled by Kumo's design tokens. Point
those tokens at the CSS variables your site already defines, and generated UI uses your colors.

## Brand tokens

Map a Kumo token to one of your variables:

| Kumo token | Your variable |
|---|---|
| `--color-kumo-brand` (primary buttons, focus, accents) | `--acme-purple` |
| `--text-color-kumo-link` | `--acme-link` |
| `--color-kumo-base`, `--color-kumo-canvas` (surfaces) | `--acme-surface`, `--acme-background` |

- **Managed API:** in the dashboard, open your project, go to the **Design** tab, and add rows under **Brand tokens**.
- **Self-hosted:** pass them to the server.

```typescript
createIntentUIHandler({
  session,
  brandTokens: { "--color-kumo-brand": "--acme-purple", "--text-color-kumo-link": "--acme-link" },
});
```

Only the names are stored. The values stay in your CSS, so light and dark mode and per-customer
themes work as your CSS defines them. The mapping applies to Intent UI's own UI only, never to the
rest of your page. A variable your page doesn't define leaves that color empty, so define it on
`:root` (or wherever your theme lives).

## Your styles and ours

Everything Intent UI draws sits inside elements marked `data-intent-ui-root`: generated pages,
customizations in your pages, and one container at the end of `<body>` for its menus, dialogs and
toasts. The SDK's stylesheet (`@intent-ui/react/styles.css`) only applies inside them:

- **It never touches your page.** Its utilities only match inside Intent UI, so your own `.flex` or
  `.px-3` keep meaning what they mean on your site.
- **Your element rules don't break it.** Rules like `button { … }` or `td { … }` don't override
  Kumo's styles inside Intent UI. More specific rules (`.content table td`) can still reach it.
- **It inherits your font**, and includes a reset, so it looks right without Tailwind.

For layout and component choices, see [Design rules](/docs/design-rules) and
[Your components](/docs/your-components).
