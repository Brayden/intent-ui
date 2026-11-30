# @intent-ui/build-plugin

Adds a stable `data-iui-id` to every JSX element in your source (not `node_modules`), so Intent UI
can target any element. Ids are `<component hash>.<n>`: a short hash of the file and enclosing
component, then the element's position in it. File paths never reach production HTML; in
development the readable `data-iui-src="<file>:<Component>:<n>"` is added too.

Skips fragments, elements that already have an id, and anything written inside `<Protected>` or an
element with `data-iui-protected`.

```ts
// vite.config.ts — runs before the React plugin compiles JSX
import intentUI from "@intent-ui/build-plugin/vite";
export default defineConfig({ plugins: [intentUI(), react()] });

// next.config.ts — webpack and Turbopack
import { withIntentUI } from "@intent-ui/build-plugin/next";
export default withIntentUI({ /* your config */ });

// webpack: "@intent-ui/build-plugin/webpack" as an `enforce: "pre"` loader for .jsx/.tsx (not node_modules)
```

Options: `include`, `exclude`, `protectedComponents` (your own wrappers that also mean protected),
`attribute`. `tagSource(code, file)` is exported for other build tools and tests.

Ids only reach the DOM for elements that render their props: HTML elements always do; components
do if they pass unknown props through.

Editing inside a component can shift its ids. Customizations keep a fingerprint of their target
(tag and text), and the SDK re-finds it within the same component, or reports it as orphaned.

## License

MIT
