import { afterEach, describe, expect, it } from "bun:test";
import worker from "../../examples/cloudflare-dashboard/worker/index";
import { verifyAccessToken } from "../../examples/cloudflare-dashboard/worker/access";

/*
 * The Cloudflare dashboard template's Worker: its tool routes over a fake Cloudflare MCP server,
 * and the Cloudflare Access check that keeps a deployed site private.
 */

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const TEAM = "acme.cloudflareaccess.com";
const AUD = "aud-123";
const b64url = (bytes: ArrayBuffer | Uint8Array) => Buffer.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)).toString("base64url");

const keys = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
const publicJwk = { ...(await crypto.subtle.exportKey("jwk", keys.publicKey)), kid: "k1" };

async function token(claims: Record<string, unknown>): Promise<string> {
  const head = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", kid: "k1" })));
  const body = b64url(new TextEncoder().encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", keys.privateKey, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(signature)}`;
}
const valid = () => token({ aud: [AUD], iss: `https://${TEAM}`, exp: Math.floor(Date.now() / 1000) + 600 });

/** Cloudflare's MCP server (initialize, tools/list, tools/call) and Access's signing keys. */
function fakeNetwork(calls: unknown[] = []) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url === `https://${TEAM}/cdn-cgi/access/certs`) return Response.json({ keys: [publicJwk] });
    const message = JSON.parse(String(init?.body)) as { id?: number; method: string; params?: { arguments?: unknown } };
    if (message.id === undefined) return new Response(null, { status: 202 });
    const result =
      message.method === "initialize"
        ? { protocolVersion: "2025-06-18", capabilities: {}, serverInfo: { name: "cf", version: "1" } }
        : message.method === "tools/list"
          ? { tools: [{ name: "search", description: "Search the API", inputSchema: { type: "object" } }, { name: "execute", description: "Run code", inputSchema: { type: "object", properties: { code: { type: "string" }, account_id: { type: "string" } } } }] }
          : (calls.push(message.params?.arguments), { structuredContent: [{ id: "w1" }] });
    return Response.json({ jsonrpc: "2.0", id: message.id, result });
  }) as typeof fetch;
}

const env = { CLOUDFLARE_API_TOKEN: "read", CLOUDFLARE_ACCOUNT_ID: "acc" };
const get = (origin: string, headers: Record<string, string> = {}) => worker.fetch(new Request(`${origin}/api/cloudflare/tools`, { headers }), env as never);

describe("the Cloudflare dashboard Worker", () => {
  it("offers the tools locally, and runs reads with the default account", async () => {
    const calls: unknown[] = [];
    fakeNetwork(calls);
    const listed = (await (await get("http://localhost:5173")).json()) as { tools: Array<{ name: string }> };
    expect(listed.tools.map((tool) => tool.name)).toEqual(["cloudflare_search", "cloudflare_query"]);
    const call = await worker.fetch(
      new Request("http://localhost:5173/api/cloudflare/call", { method: "POST", body: JSON.stringify({ tool: "cloudflare_query", args: { code: "async () => 1" } }) }),
      env as never,
    );
    expect(await call.json()).toEqual({ result: [{ id: "w1" }] });
    expect(calls).toEqual([{ code: "async () => 1", account_id: "acc" }]);
  });

  it("refuses a deployed site that isn't behind Cloudflare Access", async () => {
    fakeNetwork();
    const response = await get("https://dash.example.com");
    expect(response.status).toBe(403);
    expect(((await response.json()) as { error: string }).error).toContain("Cloudflare Access");
  });

  it("serves a deployed site only to requests Access signed for it", async () => {
    fakeNetwork();
    const protectedEnv = { ...env, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD };
    const ask = async (jwt?: string) =>
      (await worker.fetch(new Request("https://dash.example.com/api/cloudflare/tools", { headers: jwt ? { "cf-access-jwt-assertion": jwt } : {} }), protectedEnv as never)).status;
    expect(await ask()).toBe(403);
    expect(await ask(await valid())).toBe(200);
    expect(await ask(await token({ aud: ["other"], iss: `https://${TEAM}`, exp: Math.floor(Date.now() / 1000) + 600 }))).toBe(403);
    expect(await ask(await token({ aud: [AUD], iss: `https://${TEAM}`, exp: Math.floor(Date.now() / 1000) - 10 }))).toBe(403);
  });

  it("rejects a token whose signature doesn't match", async () => {
    fakeNetwork();
    const jwt = await valid();
    const [head, body] = jwt.split(".");
    const forged = `${head}.${body}.${b64url(new Uint8Array(256))}`;
    expect(await verifyAccessToken(forged, { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD })).toBe(false);
  });
});
