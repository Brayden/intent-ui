import { HttpError } from "./http";

/** Methods that don't change anything; everything else must come from an allowed origin. */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Refuses cross-site requests that change state (CSRF). The API runs with the visitor's session
 * (often a cookie), so a form or script on another site must not be able to start generation or
 * call tools. Browsers send `Origin` on every non-GET request (and `Sec-Fetch-Site`); requests
 * without either come from non-browser clients, which don't carry the visitor's cookies.
 *
 * `allowedOrigins` lists other origins that may call the API, e.g. a separate front-end domain.
 */
export function assertSameSiteRequest(request: Request, allowedOrigins: readonly string[] = []): void {
  if (SAFE_METHODS.has(request.method)) return;
  const origin = request.headers.get("origin");
  if (origin !== null) {
    if (origin === new URL(request.url).origin || allowedOrigins.includes(origin)) return;
    throw new HttpError(403, "Cross-site request refused");
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") throw new HttpError(403, "Cross-site request refused");
}
