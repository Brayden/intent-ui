/*
 * CORS for front ends on another origin than the Worker (`allowedOrigins`). Only listed origins
 * get CORS headers, with credentials allowed so a session cookie on the Worker's domain works.
 * Everyone else gets none, and the browser keeps them out.
 */

const ALLOWED_METHODS = "GET, POST, PUT, DELETE";
const DEFAULT_HEADERS = "content-type, authorization, accept";

/** The request's Origin if it's one of `allowedOrigins` (same-origin requests need no CORS). */
export function corsOrigin(request: Request, allowedOrigins: readonly string[]): string | null {
  const origin = request.headers.get("origin");
  return origin !== null && allowedOrigins.includes(origin) ? origin : null;
}

/** The answer to a CORS preflight from an allowed origin. */
export function preflightResponse(request: Request, origin: string): Response {
  return new Response(null, {
    status: 204,
    headers: {
      ...corsHeaders(origin),
      "access-control-allow-methods": ALLOWED_METHODS,
      "access-control-allow-headers": request.headers.get("access-control-request-headers") ?? DEFAULT_HEADERS,
      "access-control-max-age": "600",
    },
  });
}

/** `response` with CORS headers for `origin` (streams pass through unchanged). */
export function withCors(response: Response, origin: string): Response {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(corsHeaders(origin))) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

const corsHeaders = (origin: string) => ({ "access-control-allow-origin": origin, "access-control-allow-credentials": "true", vary: "Origin" });
