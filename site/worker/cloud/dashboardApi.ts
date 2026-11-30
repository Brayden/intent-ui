import type { Result } from "./CloudDirectory";
import type { DirectoryApi } from "./directory";
import type { Account, ProjectUpdate } from "./types";

/*
 * The dashboard's API (/api/cloud/*): sign up, log in, and manage projects, publishable keys,
 * allowed origins and the secret key. Signed in with an HttpOnly session cookie; every change
 * must come from this site (Origin) as JSON.
 */

const COOKIE = "iu_session";
const PREFIX = "/api/cloud";

const json = (body: unknown, status = 200, headers?: HeadersInit) => Response.json(body, { status, headers });
const fail = (status: number, message: string) => json({ error: message }, status);

const sessionCookie = (token: string, secure: boolean) =>
  `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 86_400}${secure ? "; Secure" : ""}`;
const clearCookie = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;

function cookieToken(request: Request): string | null {
  const match = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(request.headers.get("cookie") ?? "");
  return match?.[1] ?? null;
}

/** The JSON body, or null; and whether the request may change things (same origin, JSON). */
async function body(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const value: unknown = await request.json().catch(() => null);
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

const sameOrigin = (request: Request) => {
  const origin = request.headers.get("origin");
  return origin === null ? request.headers.get("sec-fetch-site") !== "cross-site" : origin === new URL(request.url).origin;
};

const toResponse = <T>(result: Result<T>, map: (value: T) => unknown = (value) => value) => (result.ok ? json(map(result.value)) : fail(result.status, result.message));

/**
 * Checks an Anthropic API key works before it's saved: null if it does, else why not. Injected so
 * tests don't call Anthropic.
 */
export type AnthropicKeyCheck = (key: string) => Promise<string | null>;

/** Lists models with the key: cheap, and fails for invalid, revoked or disabled keys. */
export const checkAnthropicKey: AnthropicKeyCheck = async (key) => {
  const response = await fetch("https://api.anthropic.com/v1/models?limit=1", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01" } }).catch(() => null);
  if (!response) return "Couldn't reach Anthropic to check the key. Try again.";
  if (response.ok) return null;
  if (response.status === 401 || response.status === 403) return "Anthropic didn't accept that key. Check it in the Anthropic Console.";
  return `Anthropic answered ${response.status} when checking the key. Try again.`;
};

export function createDashboardApi(directory: DirectoryApi, checkKey: AnthropicKeyCheck = checkAnthropicKey) {
  return async (request: Request): Promise<Response | null> => {
    const url = new URL(request.url);
    if (url.pathname !== PREFIX && !url.pathname.startsWith(`${PREFIX}/`)) return null;
    const path = url.pathname.slice(PREFIX.length).replace(/\/+$/, "") || "/";
    const method = request.method;
    if (method !== "GET" && !sameOrigin(request)) return fail(403, "Cross-site request refused");
    const secure = url.protocol === "https:";

    if (method === "POST" && (path === "/signup" || path === "/login")) {
      const input = await body(request);
      const email = typeof input?.email === "string" ? input.email : "";
      const password = typeof input?.password === "string" ? input.password : "";
      if (path === "/signup") {
        const result = await directory.signUp(email, password);
        return result.ok ? json({ account: result.value.account }, 200, { "set-cookie": sessionCookie(result.value.sessionToken, secure) }) : fail(result.status, result.message);
      }
      const result = await directory.logIn(email, password);
      if (!result.ok) return fail(result.status, result.message);
      const account = await directory.accountForSession(result.value);
      return json({ account }, 200, { "set-cookie": sessionCookie(result.value, secure) });
    }

    const token = cookieToken(request);
    const account = token ? await directory.accountForSession(token) : null;
    if (method === "POST" && path === "/logout") {
      if (token) await directory.logOut(token);
      return json({ ok: true }, 200, { "set-cookie": clearCookie });
    }
    if (!account || !token) return fail(401, "Log in to continue");
    return route(directory, account, method, path, request, checkKey);
  };
}

async function route(directory: DirectoryApi, account: Account, method: string, path: string, request: Request, checkKey: AnthropicKeyCheck): Promise<Response> {
  if (method === "GET" && path === "/me") return json({ account });
  if (path === "/projects") {
    if (method === "GET") return json(await directory.listProjects(account.id));
    if (method === "POST") {
      const input = await body(request);
      return toResponse(await directory.createProject(account.id, typeof input?.name === "string" ? input.name : ""));
    }
  }
  const project = /^\/projects\/([^/]+)(?:\/(keys|secret|anthropic-key|design)(?:\/([^/]+))?)?$/.exec(path);
  if (!project) return fail(404, "Not found");
  const [, projectId = "", section, keyId] = project;
  if (!section && method === "GET") return toResponse(await directory.project(account.id, projectId));
  if (!section && method === "PUT") {
    const input = await body(request);
    if (!input) return fail(400, "Send the changes as JSON");
    const update: ProjectUpdate = {};
    if (typeof input.name === "string") update.name = input.name;
    if (Array.isArray(input.allowedOrigins)) update.allowedOrigins = input.allowedOrigins.filter((origin): origin is string => typeof origin === "string");
    if (typeof input.allowAnonymous === "boolean") update.allowAnonymous = input.allowAnonymous;
    if (typeof input.model === "string" || input.model === null) update.model = input.model;
    if (typeof input.dailyGenerationLimit === "number") update.dailyGenerationLimit = input.dailyGenerationLimit;
    if (input.connections === "all" || input.connections === "page") update.connections = input.connections;
    if (input.brandTokens !== null && typeof input.brandTokens === "object" && !Array.isArray(input.brandTokens)) update.brandTokens = input.brandTokens as Record<string, string>;
    return toResponse(await directory.updateProject(account.id, projectId, update));
  }
  if (section === "keys" && !keyId && method === "POST") return toResponse(await directory.createKey(account.id, projectId));
  if (section === "keys" && keyId && method === "DELETE") return toResponse(await directory.revokeKey(account.id, projectId, keyId), () => ({ ok: true }));
  if (section === "anthropic-key" && method === "PUT") {
    const key = (await body(request))?.key;
    if (typeof key !== "string" || !key.trim()) return fail(400, "Paste your Anthropic API key");
    const problem = await checkKey(key.trim());
    if (problem) return fail(400, problem);
    return toResponse(await directory.setAnthropicKey(account.id, projectId, key));
  }
  if (section === "design" && !keyId && method === "GET") return toResponse(await directory.design(account.id, projectId));
  if (section === "design" && !keyId && method === "PUT") {
    const input = await body(request);
    if (typeof input?.design !== "string") return fail(400, "Send the design rules as { design: string }");
    return toResponse(await directory.saveDesign(account.id, projectId, input.design));
  }
  if (section === "anthropic-key" && method === "DELETE") return toResponse(await directory.removeAnthropicKey(account.id, projectId));
  if (section === "secret" && method === "POST") return toResponse(await directory.rotateSecret(account.id, projectId), (secret) => ({ secret }));
  return fail(404, "Not found");
}
