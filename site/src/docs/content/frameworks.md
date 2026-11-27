# Frameworks and routers

The server handler runs in a Cloudflare Worker whatever your front end is. The two things that
differ between frameworks are the build step (tagging your JSX) and routing.

## Vite

```typescript
// vite.config.ts
import intentUI from "@intent-ui/build-plugin/vite";
export default defineConfig({ plugins: [intentUI(), react()] });
```

The plugin runs before the React plugin compiles JSX, whatever order you list them in. In
development (`vite dev`) elements also get a readable `data-iui-src="src/Card.tsx:Card:0"` to help
you see what's what.

## React Router

React Router listens to the browser's history, so links inside generated pages work without any
setup. If you'd rather they go through the router (to keep its state, or for transitions), pass its
`navigate`:

```tsx
function Root() {
  const navigate = useNavigate();
  return (
    <IntentUIProvider navigate={(href, { replace }) => navigate(href, { replace })} routes={["/projects/:id"]}>
      <Outlet />
    </IntentUIProvider>
  );
}

// A generated page and the pages it creates under it
<Route path="/views/:id/*" element={<ViewRoute />} />
```

## Next.js (app router)

Next.js tags components with both of its bundlers:

```typescript
// next.config.ts
import { withIntentUI } from "@intent-ui/build-plugin/next";
export default withIntentUI({ /* your config */ });
```

`@intent-ui/react` is a client module (`"use client"`), and it renders on the server without
touching browser APIs: user-specific state is applied once the page loads. Put the provider in a
client component and pass the router:

```tsx
// app/intent-ui.tsx
"use client";
import { IntentUIProvider } from "@intent-ui/react";
import { useRouter } from "next/navigation";
import "@intent-ui/react/styles.css";

export function IntentUI({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <IntentUIProvider navigate={(href, { replace }) => (replace ? router.replace(href) : router.push(href))}>
      {children}
    </IntentUIProvider>
  );
}
```

```tsx
// app/layout.tsx
<body>
  <IntentUI>{children}</IntentUI>
</body>
```

Generated pages go on a catch-all route, e.g. `app/views/[id]/[[...page]]/page.tsx`, rendering
`<GeneratedPage basePath={`/views/${id}`} id={id} />` from a client component.

The server handler needs a Worker: deploy Next.js on Cloudflare (with the OpenNext adapter) and
call the handler from your Worker entry, or keep Next.js where it is and run the server as its own
Worker ([Server and client](/docs/server-and-client)).

## webpack

Add the loader as a `pre` rule for your own `.jsx`/`.tsx` files:

```typescript
module.exports = {
  module: {
    rules: [
      { test: /\.[jt]sx$/, exclude: /node_modules/, enforce: "pre", use: ["@intent-ui/build-plugin/webpack"] },
    ],
  },
};
```

## Other build tools

`tagSource(code, file)` from `@intent-ui/build-plugin/core` tags one module's source, for build
tools without a plugin. Run it on your `.jsx`/`.tsx` files before JSX is compiled.
