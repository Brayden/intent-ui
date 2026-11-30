/*
 * Which host pages a customization applies to. A patch's `page` is either an exact pathname
 * ("/billing") or one of the host's route patterns ("/users/:id", "/docs/*"), so a change made on
 * one user's page applies to every user's page. Hosts list their patterns in `routes`.
 */

/** Splits a path into segments, ignoring a trailing slash. */
const segmentsOf = (path: string) => path.replace(/\/+$/, "").split("/").slice(1);

/** True if `pathname` matches `pattern`: ":name" matches one segment, a final "*" the rest. */
export function matchesRoute(pattern: string, pathname: string): boolean {
  const want = segmentsOf(pattern);
  const got = segmentsOf(pathname);
  for (let i = 0; i < want.length; i++) {
    const part = want[i]!; // i < want.length
    if (part === "*" && i === want.length - 1) return true;
    if (i >= got.length) return false;
    if (!part.startsWith(":") && part !== got[i]) return false;
  }
  return want.length === got.length;
}

/** The pattern a new customization on `pathname` is saved under: the first matching route, else the path itself. */
export function routeFor(pathname: string, routes: readonly string[] = []): string {
  return routes.find((pattern) => matchesRoute(pattern, pathname)) ?? pathname;
}

/** True if a patch saved for `page` (omitted: every page) applies at `pathname`. */
export function appliesOn(page: string | undefined, pathname: string): boolean {
  return page === undefined || page === pathname || matchesRoute(page, pathname);
}
