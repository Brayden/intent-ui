import { loadEnv, type Plugin } from "vite";
// The same bridge as the Cloudflare dashboard template, served here by the dev server.
import { createCloudflareBridge } from "../../cloudflare-dashboard/worker/bridge";

/*
 * The example site's backend for its Cloudflare tools, as dev-server routes (a real site would
 * put these in its own API, behind its own session):
 *   GET  /acme-api/cloudflare/tools  → the tools the page offers (404 when no token is set)
 *   POST /acme-api/cloudflare/call   → { tool, args } → { result } or { error }
 * Tokens come from examples/host/.env.local (CLOUDFLARE_API_TOKEN, optional CLOUDFLARE_WRITE_TOKEN
 * and CLOUDFLARE_ACCOUNT_ID). They have no VITE_ prefix, so they never reach the browser.
 */

// The few request/response members used (Node's types aren't installed in this repo).
type Request = { method?: string; url?: string; headers: Record<string, string | string[] | undefined>; on(event: string, listener: (chunk?: unknown) => void): void };
type Response = { statusCode: number; setHeader(name: string, value: string): void; end(body: string): void };

const send = (response: Response, status: number, body: unknown) => {
  response.statusCode = status;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(body));
};

const readBody = (request: Request) =>
  new Promise<string>((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => (body += String(chunk)));
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });

export function cloudflareTools(): Plugin {
  return {
    name: "acme-cloudflare-tools",
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.envDir || server.config.root, "CLOUDFLARE_");
      const readToken = env.CLOUDFLARE_API_TOKEN;
      const bridge = readToken
        ? createCloudflareBridge({ readToken, writeToken: env.CLOUDFLARE_WRITE_TOKEN || undefined, accountId: env.CLOUDFLARE_ACCOUNT_ID || undefined })
        : null;

      server.middlewares.use("/acme-api/cloudflare", async (incoming, outgoing) => {
        const request = incoming as unknown as Request;
        const response = outgoing as unknown as Response;
        // Only this site's own pages (the browser marks cross-site requests).
        if (request.headers["sec-fetch-site"] === "cross-site") return send(response, 403, { error: "Cross-site request refused" });
        if (!bridge) return send(response, 404, { error: "Set CLOUDFLARE_API_TOKEN in examples/host/.env.local to enable Cloudflare tools" });
        try {
          if (request.method === "GET" && request.url === "/tools") return send(response, 200, { tools: await bridge.tools() });
          if (request.method === "POST" && request.url === "/call") {
            const { tool, args } = JSON.parse(await readBody(request)) as { tool: string; args?: Record<string, unknown> };
            return send(response, 200, { result: await bridge.call(tool, args ?? {}) });
          }
          send(response, 404, { error: "Not found" });
        } catch (error) {
          send(response, 502, { error: (error as Error).message });
        }
      });
    },
  };
}
