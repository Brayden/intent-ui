import {
  CreateConnectionRequestSchema,
  ToolPolicyRequestSchema,
  type ConnectionSummary,
  type CreateConnectionResponse,
} from "../../shared/api";
import { builtinSummaries } from "../connections/registry";
import {
  completeAuthorization,
  connect,
  connectionsStore,
  createConnection,
  failAuthorization,
  getStored,
  listActivity,
  listStored,
  setToolPolicy,
  startAuthorization,
  summarize,
} from "../connections/service";
import type { Env } from "../env";
import { HttpError, readJson } from "../lib/http";
import type { Params } from "./workspaces";

const originOf = (request: Request) => new URL(request.url).origin;

/**
 * The page the user started from (to return to after an OAuth sign-in): the Referer, if it's on
 * this origin or an allowed front-end origin, so a host app's page gets the user back rather
 * than the standalone app's home.
 */
function returnToOf(request: Request, env: Env): string | undefined {
  const referer = request.headers.get("referer");
  if (!referer) return undefined;
  try {
    const url = new URL(referer);
    if (url.origin === originOf(request)) return `${url.pathname}${url.search}`;
    return env.allowedOrigins.includes(url.origin) ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/** GET /api/connections — the user's connections, then the built-ins. */
export async function listConnections(_request: Request, env: Env): Promise<Response> {
  const stored = await listStored(env);
  const body: ConnectionSummary[] = [...stored.map(summarize), ...builtinSummaries(env, stored)];
  return Response.json(body);
}

/** POST /api/connections — add (or reconnect) one; OAuth answers with the URL to sign in at. */
export async function addConnection(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request, CreateConnectionRequestSchema);
  const { connection, authUrl } = await createConnection(env, body, originOf(request), returnToOf(request, env));
  const response: CreateConnectionResponse = { connection: summarize(connection), authUrl };
  return Response.json(response, { status: 201 });
}

/** POST /api/connections/:id/authorize — sign in again (OAuth). */
export async function reauthorize(request: Request, env: Env, { id = "" }: Params): Promise<Response> {
  const connection = await getStored(env, id);
  if (connection.auth !== "oauth") throw new HttpError(400, `${connection.name} uses a token: reconnect it with a new one`);
  return Response.json({ authUrl: await startAuthorization(env, connection, originOf(request), returnToOf(request, env)) });
}

/** GET /api/connections/oauth/callback — where the authorization server sends the user back. */
export async function oauthCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  // Back to the page the sign-in started from, with the result in the query (the settings UI shows it).
  const back = (params: Record<string, string>, returnTo = "/") => {
    const target = new URL(returnTo, url.origin);
    for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
    return Response.redirect(target.toString(), 302);
  };
  if (!code) {
    const message = url.searchParams.get("error_description") ?? url.searchParams.get("error") ?? "Sign-in was cancelled";
    const failed = await failAuthorization(env, state, message);
    return back({ connection: failed?.id ?? "", status: "error", message }, failed?.returnTo);
  }
  try {
    const { connection, returnTo } = await completeAuthorization(env, state, code);
    return back({ connection: connection.id, status: connection.status, message: connection.error ?? "" }, returnTo);
  } catch (error) {
    return back({ status: "error", message: (error as Error).message });
  }
}

/** POST /api/connections/:id/refresh — reconnect and re-list its tools. */
export async function refreshConnection(_request: Request, env: Env, { id = "" }: Params): Promise<Response> {
  return Response.json(summarize(await connect(env, await getStored(env, id))));
}

/** PUT /api/connections/:id/tools/:tool — turn a tool on/off, or correct read vs write. */
export async function updateToolPolicy(request: Request, env: Env, { id = "", tool = "" }: Params): Promise<Response> {
  const policy = await readJson(request, ToolPolicyRequestSchema);
  return Response.json(summarize(await setToolPolicy(env, id, tool, policy)));
}

/** GET /api/connections/:id/activity — the gatekeeper's log of calls. */
export async function connectionActivity(_request: Request, env: Env, { id = "" }: Params): Promise<Response> {
  return Response.json(await listActivity(env, id));
}

/** DELETE /api/connections/:id — forget it and its credentials. */
export async function removeConnection(_request: Request, env: Env, { id = "" }: Params): Promise<Response> {
  await getStored(env, id);
  await connectionsStore(env).remove(id);
  return new Response(null, { status: 204 });
}
