# Server and client

If you self-host, the server and the client are separate packages with one connection between them:
the client calls the server's HTTP API at `endpoint`. So you can deploy them together or apart.
(With the [managed API](/docs/quick-start) there's no server of yours at all.)

| | Together | Apart |
|---|---|---|
| Server | The handler inside the Worker that serves your app | Its own Worker, e.g. `intent-ui.example.com` |
| Client | Same origin, default `endpoint` | Your front end anywhere (Cloudflare, Vercel, Netlify, your own servers), `endpoint` set to the server's URL |
| Sessions | Your existing session cookie | A cookie the server's domain can read, or a token |
| Extra setup | None | `allowedOrigins` on the server; credentials or a token on the client |

Use **together** when your app already runs on Workers. Use **apart** when it doesn't, or when you
want Intent UI deployed and scaled on its own.

## The server on its own

A Worker that only runs Intent UI:

```typescript
// intent-ui-server/src/index.ts
import { createIntentUIHandler } from "@intent-ui/server";
export { WorkspaceStore, WorkspaceDirectory, ConnectionsStore } from "@intent-ui/server";

const intentUI = createIntentUIHandler({
  // Your front ends. They get CORS (with credentials) and may make changes; others are refused.
  allowedOrigins: ["https://app.example.com"],
  session: async (request, env) => {
    const token = request.headers.get("authorization")?.replace(/^Bearer /, "");
    const claims = token ? await verifyToken(token, env) : null;
    return claims ? { userId: claims.sub } : null;
  },
});

export default {
  async fetch(request, env, ctx) {
    return (await intentUI(request, env, ctx)) ?? new Response("Not found", { status: 404 });
  },
};
```

Its `wrangler.jsonc` and secret are the same as in [Self-hosting](/docs/self-hosting#add-storage-and-the-api-key).
This project only needs `@intent-ui/server`.

The handler answers CORS preflights for `allowedOrigins` itself, and adds CORS headers (with
credentials allowed) to its responses for them, including streamed ones.

## The client on its own

Your front end only needs `@intent-ui/react` and `@intent-ui/build-plugin`. Point the provider at
the server and tell it how to authenticate.

With a token (works across any domains):

```tsx
<IntentUIProvider
  endpoint="https://intent-ui.example.com/intent-ui/api"
  headers={async () => ({ authorization: `Bearer ${await auth.getToken()}` })}
>
  <App />
</IntentUIProvider>
```

With a cookie (when the server's domain can read your session cookie, e.g. `app.example.com` and
`intent-ui.example.com` with a cookie set for `example.com`):

```tsx
<IntentUIProvider
  endpoint="https://intent-ui.example.com/intent-ui/api"
  fetch={(url, init) => fetch(url, { ...init, credentials: "include" })}
>
```

> [!WARNING]
> Browsers increasingly block cookies on requests to a different site (e.g. `my-app.vercel.app`
> calling `intent-ui.workers.dev`). Across unrelated domains, use a token.

## Sign-in to connected services

When a user connects a service like GitHub with OAuth, the provider's sign-in page redirects back
to the server (`/intent-ui/api/connections/oauth/callback`), and the server then sends the user
back to the page they started from, on your front end's origin.

That redirect is a normal page load, so it carries cookies but not your `headers`. With token
auth, give the server a way to recognize the user on that one request, such as a session cookie
on its own domain, or offer token-based connections only.

## Local development

Run the two separately, e.g. the server with `wrangler dev` on port 8787 and your app on 5173:

```typescript
createIntentUIHandler({ allowedOrigins: ["http://localhost:5173"], session: () => ({ userId: "dev" }) });
```

```tsx
<IntentUIProvider endpoint="http://localhost:8787/intent-ui/api">
```

Or keep one origin in development by proxying `/intent-ui/api` from your dev server to the
Worker (Vite: `server.proxy`). If you proxy, set the forwarded `Origin` to the Worker's own, or list
your dev origin in `allowedOrigins`.
