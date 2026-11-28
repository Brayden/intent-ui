import type { Bindings, Env } from "./env";
import type { Connection } from "./connections/types";
import type { GenerationContext, GenerationKind, ModelUsage } from "./generation";
import { configureCatalog, type CatalogConfig } from "../shared/catalog";
import { errorResponse, HttpError } from "./lib/http";
import { corsOrigin, preflightResponse, withCors } from "./lib/cors";
import { assertSameSiteRequest } from "./lib/requestGuard";
import { handleAmend } from "./routes/amend";
import { handleCompose } from "./routes/compose";
import {
  addConnection,
  connectionActivity,
  listConnections,
  oauthCallback,
  reauthorize,
  refreshConnection,
  removeConnection,
  updateToolPolicy,
} from "./routes/connections";
import { loadRegistry, withRegistry } from "./connections/registry";
import { userFromState } from "./connections/oauthState";
import { handleGeneratePage } from "./routes/pages";
import { handleMaterialize } from "./routes/intents";
import { handleResearchRefresh } from "./routes/research";
import { handleToolCall } from "./routes/tools";
import {
  createWorkspace,
  deleteWorkspace,
  getDocument,
  getWorkspace,
  listWorkspaces,
  postChange,
  putTemplate,
  refreshData,
  saveWorkspace,
  type Params,
} from "./routes/workspaces";
import { getHostPatches, postHostData, postHostEdit, putHostPatches } from "./routes/host";
import { getCapabilities, openPageSession, pageSocket, userFromTicket } from "./routes/page";
import { PAGE_SESSION_HEADER } from "../shared/api";
import { designIssue } from "./llm/design";
import { brandTokensIssue } from "../shared/theme";

/*
 * The Intent UI server: every API route behind one fetch handler that a Cloudflare Worker mounts
 * at any path. The standalone app (worker/index.ts) is one user of it; a host app embedding the
 * SDK is another. Requires Cloudflare: storage is the three Durable Objects in `Bindings`.
 */

/** Who's making a request. `userId` scopes their workspaces, connections and customizations. */
export type Session = { userId: string };

/** Mounted under "/intent-ui/api" unless `basePath` says otherwise (the React SDK's default too). */
export const DEFAULT_BASE_PATH = "/intent-ui/api";

export type IntentUIHandlerOptions = {
  /**
   * Who's signed in, from the host's own session (a cookie, a header). Required: each user gets
   * their own workspaces, connections and customizations, and pays for their own generations.
   * Return null to reject the request (401). For local development, `() => ({ userId: "dev" })`.
   */
  session: (request: Request, env: Bindings) => Promise<Session | null> | Session | null;
  /** Where requests are routed. Defaults to "/intent-ui/api". */
  basePath?: string;
  /**
   * Tools from the host's own API, offered next to the user's connections: for generated UI to read
   * the host's data (sources) and act on it (actions), through the same gatekeeper.
   */
  tools?: Connection[] | ((request: Request, env: Bindings, session: Session) => Connection[] | Promise<Connection[]>);
  /**
   * Front ends on other origins, e.g. "https://app.example.com" when the Worker runs on its own
   * domain. They get CORS (with credentials) and may make state-changing requests. Same-origin
   * requests are always allowed; other cross-site requests that change state are refused (CSRF).
   */
  allowedOrigins?: string[];
  /**
   * Called before every request that runs the model, to rate-limit or budget generation. Throw, or
   * return a Response (e.g. 429), to refuse it; return nothing to allow it.
   */
  beforeGenerate?: (context: GenerationContext, env: Bindings) => void | Response | Promise<void | Response>;
  /** Called with the tokens each model call used, for metering. Runs after the response with `waitUntil` when given. */
  onUsage?: (usage: ModelUsage, context: GenerationContext, env: Bindings) => void | Promise<void>;
  /**
   * Your catalog (from `defineCatalog`): your own component types for the model to use, and
   * optionally the only types new UI may use. Pass the same catalog to the React provider.
   */
  catalog?: CatalogConfig;
  /**
   * Which data generated UI may use. "all" (the default): the page's tools, your `tools`, and the
   * connections each user adds (GitHub, Linear, …) plus the web. "page": only the page's tools
   * (WebMCP or the provider's `tools`) and your `tools`; user connections, web fetch, web search
   * and research are off, and their routes refuse (ADR 0020).
   */
  connections?: "all" | "page";
  /**
   * Your product's design rules, as Markdown (a DESIGN.md): page structure, when to use which
   * patterns, empty states, voice. The model follows them in everything it builds; items under a
   * heading marked "(rules)" always apply. Up to 12,000 characters. See ADR 0022.
   */
  design?: string;
  /**
   * Your brand, by mapping Kumo's tokens to CSS variables your site already defines, e.g.
   * `{ "--color-kumo-brand": "--acme-purple" }`. Intent UI's UI then uses your values (light and
   * dark, per customer, as your CSS says). See ADR 0023.
   */
  brandTokens?: Record<string, string>;
  /** Include the demo HR data source. Defaults to false. */
  demoData?: boolean;
  /** @internal The standalone app: its single user keeps the storage it has always used. */
  legacyDirectory?: boolean;
};

/** Handles a request if it's under `basePath`; returns null otherwise so the host can handle it. */
export type IntentUIHandler = (request: Request, env: Bindings, ctx?: Pick<ExecutionContext, "waitUntil">) => Promise<Response | null>;

type Handler = (request: Request, env: Env, params: Params) => Promise<Response> | Response;
/**
 * A route's model use (`kind`), or that its user comes from a signed value instead of the session:
 * the OAuth `state` (`fromOAuthState`: the authorization server's redirect carries no session
 * headers), or a page socket's ticket (`fromPageTicket`: a browser can't add headers to a WebSocket).
 */
type RouteOptions = GenerationKind | "fromOAuthState" | "fromPageTicket";
type Route = [method: string, pattern: string, handler: Handler, options?: RouteOptions];

/** Routing only; handlers live in routes/. The last column marks routes that run the model, or the OAuth callback. */
const routes: Route[] = [
  ["GET", "/api/health", () => Response.json({ ok: true, service: "intent-ui" })],
  ["GET", "/api/workspaces", listWorkspaces],
  ["POST", "/api/workspaces", createWorkspace],
  ["GET", "/api/workspaces/:id", getWorkspace],
  ["PUT", "/api/workspaces/:id", saveWorkspace],
  ["DELETE", "/api/workspaces/:id", deleteWorkspace],
  ["POST", "/api/workspaces/:id/data", refreshData],
  ["GET", "/api/host/patches", getHostPatches],
  ["PUT", "/api/host/patches", putHostPatches],
  ["POST", "/api/host/edit", postHostEdit, "edit"],
  ["POST", "/api/host/data", postHostData],
  ["GET", "/api/workspaces/:id/document", getDocument],
  ["POST", "/api/workspaces/:id/changes", postChange],
  ["POST", "/api/workspaces/:id/templates", putTemplate],
  ["POST", "/api/workspaces/:id/compose", handleCompose, "compose"],
  ["POST", "/api/workspaces/:id/pages", handleGeneratePage, "page"],
  ["POST", "/api/workspaces/:id/sources/:sourceId/research", handleResearchRefresh, "research"],
  ["POST", "/api/intents/materialize", handleMaterialize, "intent"],
  ["POST", "/api/intents/amend", handleAmend, "amend"],
  ["POST", "/api/tools/call", handleToolCall],
  ["GET", "/api/capabilities", getCapabilities],
  ["POST", "/api/page/session", openPageSession],
  ["GET", "/api/page/socket", pageSocket, "fromPageTicket"],
  ["GET", "/api/connections", listConnections],
  ["POST", "/api/connections", addConnection],
  ["GET", "/api/connections/oauth/callback", oauthCallback, "fromOAuthState"],
  ["POST", "/api/connections/:id/authorize", reauthorize],
  ["POST", "/api/connections/:id/refresh", refreshConnection],
  ["PUT", "/api/connections/:id/tools/:tool", updateToolPolicy],
  ["GET", "/api/connections/:id/activity", connectionActivity],
  ["DELETE", "/api/connections/:id", removeConnection],
];

/** Matches "/api/workspaces/:id" style patterns; returns params or null. */
function match(pattern: string, pathname: string): Params | null {
  const want = pattern.split("/");
  const got = pathname.split("/");
  if (want.length !== got.length) return null;
  const params: Params = {};
  for (let i = 0; i < want.length; i++) {
    const part = want[i] ?? "";
    if (part.startsWith(":")) params[part.slice(1)] = decodeURIComponent(got[i] ?? "");
    else if (part !== got[i]) return null;
  }
  return params;
}

/** The route for a request, with its params. */
function findRoute(method: string, pathname: string): { route: Route; params: Params } | null {
  for (const route of routes) {
    const params = route[0] === method ? match(route[1], pathname) : null;
    if (params) return { route, params };
  }
  return null;
}

/** The OAuth callback's user, from its `state` (see oauthState.ts). */
function oauthSession(request: Request): Session | null {
  const userId = userFromState(new URL(request.url).searchParams.get("state") ?? "");
  return userId ? { userId } : null;
}

/**
 * A page socket's user, from its ticket (routes/page.ts). Browsers send Origin with a WebSocket,
 * so only the app's own pages (and `allowedOrigins`) can open one.
 */
function pageTicketSession(request: Request, allowedOrigins: readonly string[]): Session | null {
  const origin = request.headers.get("origin");
  if (origin === null || (origin !== new URL(request.url).origin && !allowedOrigins.includes(origin))) throw new HttpError(403, "Cross-site socket refused");
  const userId = userFromTicket(new URL(request.url).searchParams.get("ticket") ?? "");
  return userId ? { userId } : null;
}

/** Routes the "page" policy turns off: the user's own connections and web research. */
const OUTSIDE_DATA = /^\/api\/(connections(\/|$)|workspaces\/[^/]+\/sources\/[^/]+\/research$)/;

/** A page session id from the request, if it looks like one (ids are hex; the store checks the rest). */
const pageSessionOf = (request: Request): string | null => {
  const value = request.headers.get(PAGE_SESSION_HEADER);
  return value && /^[0-9a-f]{32}$/.test(value) ? value : null;
};

/** An abort signal for this request's work: aborted with the request, or by `cancel()`. */
function requestSignal(request: Request): { signal: AbortSignal; cancel: () => void } {
  const controller = new AbortController();
  const cancel = () => controller.abort(new Error("The client went away"));
  // Workers abort request.signal when the client disconnects (compatibility flag `enable_request_signal`).
  if (request.signal?.aborted) cancel();
  else request.signal?.addEventListener("abort", cancel, { once: true });
  return { signal: controller.signal, cancel };
}

export function createIntentUIHandler(options: IntentUIHandlerOptions): IntentUIHandler {
  if (typeof options?.session !== "function") {
    throw new Error("createIntentUIHandler: `session` is required. Return { userId } for the signed-in user, or null to reject.");
  }
  // Applied to this Worker's catalog: the prompts and validators read it.
  configureCatalog(options.catalog);
  const basePath = (options.basePath ?? DEFAULT_BASE_PATH).replace(/\/+$/, "");
  const allowedOrigins = options.allowedOrigins ?? [];
  const connectionsPolicy = options.connections ?? "all";
  const designProblem = options.design ? designIssue(options.design) : null;
  if (designProblem) throw new Error(`createIntentUIHandler: ${designProblem}`);
  const brandProblem = options.brandTokens ? brandTokensIssue(options.brandTokens) : null;
  if (brandProblem) throw new Error(`createIntentUIHandler: brandTokens: ${brandProblem}`);
  return async (request, bindings, ctx) => {
    const url = new URL(request.url);
    if (url.pathname !== basePath && !url.pathname.startsWith(`${basePath}/`)) return null;
    const cors = corsOrigin(request, allowedOrigins);
    if (request.method === "OPTIONS") return cors ? preflightResponse(request, cors) : new Response(null, { status: 204 });
    const response = await handle(request, bindings, ctx, `/api${url.pathname.slice(basePath.length)}`);
    // A WebSocket upgrade (101) must be returned as is.
    return cors && response.status !== 101 ? withCors(response, cors) : response;
  };

  async function handle(request: Request, bindings: Bindings, ctx: Pick<ExecutionContext, "waitUntil"> | undefined, pathname: string): Promise<Response> {
    try {
      assertSameSiteRequest(request, allowedOrigins);
      const found = findRoute(request.method, pathname);
      const [, , handler, routeOption] = found?.route ?? [];
      const session =
        routeOption === "fromOAuthState"
          ? oauthSession(request)
          : routeOption === "fromPageTicket"
            ? pageTicketSession(request, allowedOrigins)
            : await options.session(request, bindings);
      if (!session?.userId) throw new HttpError(401, "Sign in to use Intent UI");
      if (!found || !handler) throw new HttpError(404, "Not found");
      if (connectionsPolicy === "page" && OUTSIDE_DATA.test(pathname)) throw new HttpError(403, "This app only uses its own data, so outside connections and web research are off");
      const kind = routeOption === "fromOAuthState" || routeOption === "fromPageTicket" ? undefined : routeOption;

      const generation: GenerationContext | null = kind ? { kind, userId: session.userId, request } : null;
      if (generation && options.beforeGenerate) {
        const refusal = await options.beforeGenerate(generation, bindings);
        if (refusal instanceof Response) return refusal;
      }
      const reportUsage = (usage: ModelUsage) => {
        if (!generation || !options.onUsage) return;
        const reported = Promise.resolve(options.onUsage(usage, generation, bindings)).catch((error: unknown) => console.error("[intent-ui] onUsage failed", error));
        ctx?.waitUntil(reported);
      };
      const hostTools = typeof options.tools === "function" ? await options.tools(request, bindings, session) : (options.tools ?? []);
      const env: Env = {
        ...bindings,
        ...requestSignal(request),
        user: session.userId,
        hostTools,
        basePath,
        demoData: options.demoData ?? false,
        legacyDirectory: options.legacyDirectory ?? false,
        allowedOrigins,
        generation,
        reportUsage,
        connectionsPolicy,
        pageSession: pageSessionOf(request),
        design: options.design ?? null,
        brandTokens: options.brandTokens ?? {},
      };
      // Each request sees the user's live connections, behind the gatekeeper (ADR 0014).
      const run = () => handler(request, env, found.params);
      const bare = pathname.startsWith("/api/connections") || pathname.startsWith("/api/page/") || pathname === "/api/capabilities";
      return await (bare ? run() : withRegistry(await loadRegistry(env), run));
    } catch (error) {
      return errorResponse(error);
    }
  }
}
