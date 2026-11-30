import { verifyUserToken } from "../../../shared/auth/userToken";
import type { Bindings } from "../../../worker/env";
import { createIntentUIHandler, type IntentUIHandler, type Session } from "../../../worker/handler";
import { HttpError } from "../../../worker/lib/http";
import type { DirectoryApi } from "./directory";
import type { KeyTarget } from "./types";

/*
 * The managed API: /v1/<publishable key>/* is the Intent UI server for that key's project, so a
 * host needs no Worker or Durable Objects of its own. Each project's users, documents and
 * connections are stored apart (their ids are prefixed with the project), browsers may only use a
 * key from the project's allowed origins, and users are either anonymous (one per browser, if the
 * project allows it) or named by a token the host's backend signed with the project's secret key.
 */

const PATH = /^\/v1\/(pk_live_[A-Za-z0-9]+)(?:\/|$)/;
const ANONYMOUS_ID = /^[A-Za-z0-9_-]{16,64}$/;
/** Key settings (origins, revocation) take effect within this long. */
const CACHE_MS = 30_000;

const errorWithCors = (status: number, message: string, origin: string | null) =>
  Response.json({ error: message }, { status, headers: origin ? { "access-control-allow-origin": origin, vary: "Origin" } : {} });

/** Who's asking, for a project: its allowed origins first, then a user token or an anonymous id. */
export async function managedSession(request: Request, target: KeyTarget): Promise<Session> {
  const origin = request.headers.get("origin");
  if (!origin || !target.allowedOrigins.includes(origin)) {
    throw new HttpError(403, `This publishable key can't be used from ${origin ?? "outside a browser"}. Add the origin to the project's allowed origins in the Intent UI dashboard.`);
  }
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/)?.[1];
  if (bearer) {
    if (!target.secret) throw new HttpError(401, "This project has no secret key yet, so it can't verify user tokens. Create one in the dashboard.");
    const user = await verifyUserToken(bearer, target.secret);
    if (!user) throw new HttpError(401, "The user token is invalid or expired. Get a new one from your server.");
    return { userId: `${target.projectId}/u/${user.userId}` };
  }
  const anonymous = request.headers.get("x-intent-ui-anonymous");
  if (anonymous && ANONYMOUS_ID.test(anonymous)) {
    if (!target.allowAnonymous) throw new HttpError(401, "This project requires signed-in users: pass getToken to the provider.");
    return { userId: `${target.projectId}/a/${anonymous}` };
  }
  throw new HttpError(401, "No user: pass getToken to the provider, or allow anonymous users for this project.");
}

/** The managed API, given how to reach the CloudDirectory from a request's bindings. */
export function createManagedApi(directoryFor: (env: Bindings) => DirectoryApi) {
  const cache = new Map<string, { at: number; target: KeyTarget; handler: IntentUIHandler }>();

  const handlerFor = (key: string, target: KeyTarget): IntentUIHandler =>
    createIntentUIHandler({
      basePath: `/v1/${key}`,
      allowedOrigins: target.allowedOrigins,
      connections: target.connections,
      design: target.design ?? undefined,
      brandTokens: target.brandTokens,
      session: (request) => managedSession(request, target),
      beforeGenerate: async (_context, env) => {
        // Every project brings its own Anthropic key; there's no shared one to fall back on.
        if (!target.anthropicKey) {
          return Response.json({ error: "This project has no Anthropic API key yet. Add one in the Intent UI dashboard to generate." }, { status: 402 });
        }
        if (await directoryFor(env).consumeGeneration(target.projectId)) return;
        return Response.json({ error: "This project reached its daily generation limit. It resets at midnight UTC." }, { status: 429 });
      },
      onUsage: (usage, _context, env) => directoryFor(env).recordUsage(target.projectId, usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens, usage.outputTokens),
    });

  async function lookup(key: string, env: Bindings) {
    const cached = cache.get(key);
    if (cached && Date.now() - cached.at < CACHE_MS) return cached;
    const target = await directoryFor(env).keyTarget(key);
    if (!target) {
      cache.delete(key);
      return null;
    }
    const entry = { at: Date.now(), target, handler: handlerFor(key, target) };
    cache.set(key, entry);
    return entry;
  }

  return async (request: Request, env: Bindings, ctx?: Pick<ExecutionContext, "waitUntil">): Promise<Response | null> => {
    const key = PATH.exec(new URL(request.url).pathname)?.[1];
    if (!key) return null;
    const origin = request.headers.get("origin");
    // Preflights are answered for any origin: the request itself is checked, and a clear error
    // (not an opaque CORS failure) tells developers to add their origin.
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          ...(origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true", vary: "Origin" } : {}),
          "access-control-allow-methods": "GET, POST, PUT, DELETE",
          "access-control-allow-headers": request.headers.get("access-control-request-headers") ?? "content-type, authorization, x-intent-ui-anonymous",
          "access-control-max-age": "600",
        },
      });
    }
    const entry = await lookup(key, env);
    if (!entry) return errorWithCors(401, "Unknown or revoked publishable key", origin);
    // The project's own key and model, never the platform's (the site has no Anthropic key).
    const projectEnv: Bindings = { ...env, ANTHROPIC_API_KEY: entry.target.anthropicKey ?? undefined, ANTHROPIC_MODEL: entry.target.model ?? undefined };
    const response = await entry.handler(request, projectEnv, ctx);
    if (!response) return null;
    // Errors for origins that aren't allowed stay readable, so the message reaches the developer.
    if (response.status >= 400 && origin && !entry.target.allowedOrigins.includes(origin) && !response.headers.has("access-control-allow-origin")) {
      const headers = new Headers(response.headers);
      headers.set("access-control-allow-origin", origin);
      headers.set("vary", "Origin");
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  };
}
