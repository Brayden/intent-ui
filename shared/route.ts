/*
 * Route patterns for host apps whose URLs carry ids (e.g. "/:accountId/home"). A pattern is a path
 * whose ":name" segments match any value; a path without any is an exact path. Used by the SDK to
 * scope customizations to a page across accounts, and by the server to remember generated pages.
 */

export type RouteParams = Record<string, string>;

const PARAM_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const PLACEHOLDER = /^:([A-Za-z_][A-Za-z0-9_]*)$/;

const segments = (path: string): string[] => path.split("/").filter(Boolean);

const decode = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** Whether the pattern has any ":name" segments (otherwise it's an exact path). */
export const hasRouteParams = (pattern: string): boolean => segments(pattern).some((segment) => PLACEHOLDER.test(segment));

/**
 * The params in `pathname` if it matches `pattern` exactly (same number of segments), else null.
 * "/:accountId/home" matches "/abc/home" with { accountId: "abc" }.
 */
export function matchRoute(pattern: string, pathname: string): RouteParams | null {
  const want = segments(pattern);
  const have = segments(pathname);
  if (want.length !== have.length) return null;
  const params: RouteParams = {};
  for (const [index, segment] of want.entries()) {
    const placeholder = PLACEHOLDER.exec(segment);
    if (placeholder) params[placeholder[1]!] = decode(have[index]!);
    else if (segment !== have[index]) return null;
  }
  return params;
}

/**
 * The params in `pathname` if it is `pattern` or a path under it ("/:accountId/projects" prefixes
 * "/abc/projects/foo"), with the concrete path the pattern covers. Null when it isn't under it.
 */
export function matchRoutePrefix(pattern: string, pathname: string): { params: RouteParams; basePath: string } | null {
  const count = segments(pattern).length;
  const have = segments(pathname);
  if (count === 0 || have.length < count) return null;
  const basePath = `/${have.slice(0, count).join("/")}`;
  const params = matchRoute(pattern, basePath);
  return params ? { params, basePath } : null;
}

/** The pattern for `pathname`: every segment equal to a param's value becomes ":name". */
export function routePattern(pathname: string, params: RouteParams): string {
  const names = Object.entries(params).filter(([name, value]) => PARAM_NAME.test(name) && value !== "");
  const mapped = segments(pathname).map((segment) => {
    const value = decode(segment);
    const found = names.find(([, candidate]) => candidate === value);
    return found ? `:${found[0]}` : segment;
  });
  return `/${mapped.join("/")}`;
}

/** A link path with its route params as ":name" segments, keeping any query string or hash. */
export function routeTemplate(path: string, params: RouteParams): string {
  const end = path.search(/[?#]/);
  return end === -1 ? routePattern(path, params) : routePattern(path.slice(0, end), params) + path.slice(end);
}

/**
 * Fills ":name" path segments from `params` (values are URL-encoded); a query string or hash is kept
 * as is. A placeholder without a value stays, so a mistake is visible rather than silently wrong.
 */
export function fillRoute(path: string, params: RouteParams): string {
  const end = path.search(/[?#]/);
  const pathname = end === -1 ? path : path.slice(0, end);
  const rest = end === -1 ? "" : path.slice(end);
  const filled = pathname
    .split("/")
    .map((segment) => {
      const name = PLACEHOLDER.exec(segment)?.[1];
      return name !== undefined && params[name] !== undefined ? encodeURIComponent(params[name]!) : segment;
    })
    .join("/");
  return filled + rest;
}

/** How a patch's `page` reads: no page means it follows the element wherever it renders. */
export type HostScope = "page" | "route" | "everywhere";

export function scopeOf(page: string | undefined): HostScope {
  return page === undefined ? "everywhere" : hasRouteParams(page) ? "route" : "page";
}

/** "account_id", "accountId" and "AccountID" all read as "accountid". */
const looseName = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Fills the tool arguments a source left out from the host's route params: a string parameter of
 * the tool named like a route param ("account_id" for `accountId`) takes its value. This keeps
 * data tied to the URL (the account being viewed) without the page having to say so, and never
 * overrides an argument that's set. Ambiguous names (two params that read the same) are skipped.
 */
export function bindRouteArgs(args: Record<string, unknown>, inputSchema: Record<string, unknown> | undefined, route: RouteParams): Record<string, unknown> {
  const properties = inputSchema?.properties;
  if (!properties || typeof properties !== "object") return args;
  const bound = { ...args };
  for (const [key, property] of Object.entries(properties as Record<string, unknown>)) {
    if (bound[key] !== undefined || !isStringSchema(property)) continue;
    const matches = Object.entries(route).filter(([name, value]) => value !== "" && looseName(name) === looseName(key));
    if (matches.length === 1) bound[key] = matches[0]![1];
  }
  return bound;
}

const isStringSchema = (property: unknown): boolean => {
  const type = property !== null && typeof property === "object" ? (property as { type?: unknown }).type : undefined;
  return type === "string" || (Array.isArray(type) && type.includes("string"));
};
