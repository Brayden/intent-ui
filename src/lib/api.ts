import { PAGE_SESSION_HEADER, type ApiError } from "../../shared/api";

/** An API failure: the server's message (plus details), and the status and body for callers that care. */
export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
  }
}

/** How the client reaches the Intent UI server. Set once by the app, or by the SDK's provider. */
export type ApiConfig = {
  /** Where the server handler is mounted. The app uses "/api"; the SDK defaults to "/intent-ui/api". */
  base: string;
  /** The fetch to use, e.g. one that adds credentials for a cross-origin API. */
  fetch: typeof fetch;
  /** Extra headers on every request, e.g. an Authorization token. */
  headers?: () => HeadersInit | Promise<HeadersInit>;
};

let config: ApiConfig = { base: "/api", fetch: (...args) => fetch(...args) };

/**
 * Configures every API call. Module-level because the generated UI calls the API from plain
 * functions; there is one Intent UI client per page (one provider).
 */
export function configureApi(next: Partial<ApiConfig>): void {
  config = { ...config, ...next, base: (next.base ?? config.base).replace(/\/+$/, "") };
}

/** Where the Intent UI server handler is mounted (see `configureApi`). */
export function setApiBase(base: string): void {
  configureApi({ base });
}

/** Resolves an "/api/..." path against the configured base. */
export function apiUrl(path: string): string {
  return path.startsWith("/api") ? config.base + path.slice("/api".length) : path;
}

/**
 * This tab's page session (ADR 0020), set by the SDK while the page has tools: resolves to the
 * session id once its socket is up (or null). Requests carry it so the server can call the page's
 * tools; requests to set it up don't wait for it.
 */
let pageSession: (() => Promise<string | null>) | null = null;

export function setPageSession(get: (() => Promise<string | null>) | null): void {
  pageSession = get;
}

/** The configured fetch, with the configured headers merged into `init`. */
async function send(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(config.headers ? await config.headers() : undefined);
  for (const [name, value] of new Headers(init.headers)) headers.set(name, value);
  // Setting up the page socket, and the client's own settings, don't wait for the socket.
  const session = pageSession && !path.startsWith("/api/page/") && path !== "/api/capabilities" ? await pageSession() : null;
  if (session) headers.set(PAGE_SESSION_HEADER, session);
  return config.fetch(apiUrl(path), { ...init, headers });
}

/** JSON request to the Worker's /api. Throws `ApiRequestError` with the server's message. */
export async function api<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const response = await send(path, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 204) return undefined as T;
  const json: unknown = await response.json().catch(() => ({ error: response.statusText }));
  if (response.ok) return json as T;
  const error = json as ApiError;
  const message = error.details?.length ? `${error.error}: ${error.details.join("; ")}` : error.error;
  throw new ApiRequestError(message, response.status, json);
}

/**
 * POSTs to an endpoint that answers with server-sent events and calls `onEvent` with each
 * event's JSON `data`. Resolves when the stream ends. Throws `ApiRequestError` if the request
 * fails before streaming starts (e.g. validation), like `api`.
 */
export async function apiStream<E>(path: string, body: unknown, onEvent: (event: E) => void, signal?: AbortSignal): Promise<void> {
  const response = await send(path, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "text/event-stream" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) {
    const json: unknown = await response.json().catch(() => ({ error: response.statusText }));
    const error = json as ApiError;
    const message = error.details?.length ? `${error.error}: ${error.details.join("; ")}` : error.error;
    throw new ApiRequestError(message, response.status, json);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += value;
    let end: number;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const chunk = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const data = chunk
        .split("\n")
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");
      if (data) onEvent(JSON.parse(data) as E);
    }
    if (done) return;
  }
}
