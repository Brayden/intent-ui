import { describe, expect, test } from "bun:test";
import type { Bindings } from "../env";
import { createIntentUIHandler, type IntentUIHandlerOptions } from "../handler";

const env = {} as Bindings; // routes under test never reach storage
const url = (path: string) => `https://app.example.com${path}`;
const materialize = (headers: Record<string, string> = {}) =>
  new Request(url("/intent-ui/api/intents/materialize"), { method: "POST", headers: { "content-type": "application/json", ...headers }, body: "{}" });
const handler = (options: Partial<IntentUIHandlerOptions> = {}) => createIntentUIHandler({ session: () => ({ userId: "u1" }), ...options });

describe("createIntentUIHandler", () => {
  test("requires a session function", () => {
    expect(() => createIntentUIHandler({} as IntentUIHandlerOptions)).toThrow(/session/);
  });

  test("ignores requests outside its base path", async () => {
    expect(await handler()(new Request(url("/api/workspaces")), env)).toBeNull();
    expect(await handler({ basePath: "/api" })(new Request(url("/apis")), env)).toBeNull();
  });

  test("rejects requests without a session", async () => {
    const response = await handler({ session: () => null })(materialize(), env);
    expect(response?.status).toBe(401);
  });

  test("refuses cross-site writes before anything else runs", async () => {
    let asked = false;
    const response = await handler({ session: () => ((asked = true), { userId: "u1" }) })(materialize({ origin: "https://evil.test" }), env);
    expect(response?.status).toBe(403);
    expect(asked).toBe(false);
  });

  test("beforeGenerate can refuse model-backed requests", async () => {
    const seen: string[] = [];
    const response = await handler({
      beforeGenerate: (context) => {
        seen.push(`${context.kind}:${context.userId}`);
        return new Response("Slow down", { status: 429 });
      },
    })(materialize(), env);
    expect(response?.status).toBe(429);
    expect(seen).toEqual(["intent:u1"]);
  });

  test("answers CORS preflights and adds CORS headers for allowed front-end origins only", async () => {
    const app = "https://app.example.net";
    const split = handler({ allowedOrigins: [app] });
    const preflight = await split(
      new Request(url("/intent-ui/api/intents/materialize"), { method: "OPTIONS", headers: { origin: app, "access-control-request-headers": "content-type, authorization" } }),
      env,
    );
    expect(preflight?.status).toBe(204);
    expect(preflight?.headers.get("access-control-allow-origin")).toBe(app);
    expect(preflight?.headers.get("access-control-allow-credentials")).toBe("true");
    expect(preflight?.headers.get("access-control-allow-headers")).toBe("content-type, authorization");

    const missing = await split(new Request(url("/intent-ui/api/nope"), { headers: { origin: app } }), env);
    expect(missing?.status).toBe(404);
    expect(missing?.headers.get("access-control-allow-origin")).toBe(app);

    const other = await split(new Request(url("/intent-ui/api/nope"), { method: "OPTIONS", headers: { origin: "https://evil.test" } }), env);
    expect(other?.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("unknown routes are 404", async () => {
    const response = await handler()(new Request(url("/intent-ui/api/nope")), env);
    expect(response?.status).toBe(404);
  });
});
