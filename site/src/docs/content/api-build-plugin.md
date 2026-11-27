# @intent-ui/build-plugin

```bash
npm install -D @intent-ui/build-plugin
```

Adds a stable `data-iui-id` to every JSX element in your source (not `node_modules`), so any part
of a page can be targeted.

| Entry | Use |
|---|---|
| `@intent-ui/build-plugin/vite` | `plugins: [intentUI(options), react()]` (default export) |
| `@intent-ui/build-plugin/next` | `export default withIntentUI(nextConfig, options)` (webpack and Turbopack) |
| `@intent-ui/build-plugin/webpack` | A loader, as an `enforce: "pre"` rule for `.jsx`/`.tsx` |
| `@intent-ui/build-plugin/core` | `tagSource(code, file, options)` for other build tools and tests |

## Options

| Option | Type | Default | |
|---|---|---|---|
| `include` | `RegExp` | `/\.[jt]sx$/` | Files to tag (Vite). |
| `exclude` | `RegExp` | `/node_modules/` | Files to skip (Vite). |
| `protectedComponents` | `string[]` | `["Protected"]` | Components whose children aren't tagged. |
| `attribute` | `string` | `"data-iui-id"` | The attribute to add. Must match the SDK's. |

## Ids

An id is `<hash>.<n>`: a short hash of the file (relative to your project root) and the enclosing
component's name, then the element's position in that component, e.g. `0fn2xar.3`. Elements inside
a `.map()` callback belong to the component around it, and share an id across items (the SDK tells
them apart by position).

- File paths never reach production HTML. In development, `data-iui-src="src/Card.tsx:Card:3"` is
  added too.
- Ids survive changes to other components and files. A change inside a component can shift its
  ids; customizations then re-find their targets by fingerprint (see
  [After you ship a new version](/docs/customizing-pages#after-you-ship-a-new-version)).
- Fragments, elements that already have the attribute, and anything written inside a protected
  component (or an element with `data-iui-protected`) are skipped.

Ids only reach the DOM for elements that render their props: HTML elements always do; your
components do if they pass unknown props through.
