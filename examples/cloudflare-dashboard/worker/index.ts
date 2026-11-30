import { accessRefusal, type AccessEnv } from "./access";
import { createCloudflareBridge } from "./bridge";

/*
 * The site's backend: two routes that give the page its Cloudflare tools. Everything else is the
 * React app, served as static assets (wrangler.jsonc sends only /api/* here).
 *   GET  /api/cloudflare/tools  → { tools }: what the page offers Intent UI (404 when no token is set)
 *   POST /api/cloudflare/call   → { tool, args } → { result } or { error }
 */

type Env = AccessEnv & {
  /** A read-only Cloudflare API token: page data. Required. */
  CLOUDFLARE_API_TOKEN?: string;
  /** Optional token that can change things, for actions users click (they confirm each one). */
  CLOUDFLARE_WRITE_TOKEN?: string;
  /** Optional default account, used when a call doesn't name one. */
  CLOUDFLARE_ACCOUNT_ID?: string;
};

const json = (body: unknown, status = 200) => Response.json(body, { status });

// One bridge per set of tokens, kept for the life of the isolate (it caches Cloudflare's tool list).
let cached: { key: string; bridge: ReturnType<typeof createCloudflareBridge> } | null = null;
function bridgeFor(env: Env) {
  if (!env.CLOUDFLARE_API_TOKEN) return null;
  const key = `${env.CLOUDFLARE_API_TOKEN}|${env.CLOUDFLARE_WRITE_TOKEN ?? ""}|${env.CLOUDFLARE_ACCOUNT_ID ?? ""}`;
  if (cached?.key !== key) {
    cached = {
      key,
      bridge: createCloudflareBridge({
        readToken: env.CLOUDFLARE_API_TOKEN,
        writeToken: env.CLOUDFLARE_WRITE_TOKEN || undefined,
        accountId: env.CLOUDFLARE_ACCOUNT_ID || undefined,
      }),
    };
  }
  return cached.bridge;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/api/cloudflare/")) return json({ error: "Not found" }, 404);
    // Only this site's own pages: browsers mark cross-site requests.
    if (request.headers.get("sec-fetch-site") === "cross-site") return json({ error: "Cross-site request refused" }, 403);
    const refused = await accessRefusal(request, env);
    if (refused) return json({ error: refused }, 403);
    const bridge = bridgeFor(env);
    if (!bridge) return json({ error: "Set CLOUDFLARE_API_TOKEN (in .dev.vars, or `wrangler secret put` when deployed) to enable Cloudflare tools" }, 404);

    try {
      if (request.method === "GET" && pathname === "/api/cloudflare/tools") return json({ tools: await bridge.tools() });
      if (request.method === "POST" && pathname === "/api/cloudflare/call") {
        const body = (await request.json().catch(() => null)) as { tool?: unknown; args?: unknown } | null;
        if (typeof body?.tool !== "string") return json({ error: "Send { tool, args }" }, 400);
        const args = body.args !== null && typeof body.args === "object" ? (body.args as Record<string, unknown>) : {};
        return json({ result: await bridge.call(body.tool, args) });
      }
      return json({ error: "Not found" }, 404);
    } catch (error) {
      return json({ error: (error as Error).message }, 502);
    }
  },
} satisfies ExportedHandler<Env>;
