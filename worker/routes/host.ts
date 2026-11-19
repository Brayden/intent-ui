import { HostDataRequestSchema, HostEditRequestSchema, HostPatchesSchema, HostRouteRequestSchema, type HostDataResponse, type HostPatch, type HostPatchesResponse, type HostRouteResponse } from "../../shared/api";
import { hasRouteParams, matchRoute, matchRoutePrefix } from "../../shared/route";
import { blankWorkspace } from "../../shared/spec";
import { listTools } from "../connections/registry";
import { runHostSources } from "../host/data";
import { HttpError } from "../lib/http";
import type { Env } from "../env";
import { editHost } from "../host/edit";
import { readJson } from "../lib/http";
import { styles } from "../styles";
import { allClasses, collectClasses } from "../styles/collect";
import { createWorkspaceFrom, directory, store } from "./workspaces";

/* Host customizations (the SDK's patch layer): one list per user, from the host's session. */
const patchStore = (env: Env) => store(env, `__host_patches__:${env.user}`);
const KEY = "host-patches";

async function loadPatches(env: Env): Promise<HostPatch[]> {
  const json = await patchStore(env).getCached(KEY);
  const parsed = HostPatchesSchema.safeParse(json ? JSON.parse(json) : { patches: [] });
  return parsed.success ? parsed.data.patches : [];
}

async function withCss(patches: HostPatch[]): Promise<HostPatchesResponse> {
  const trees = patches.flatMap((patch) => ("block" in patch ? [patch.block] : []));
  return { patches, css: trees.length > 0 ? await styles.css(allClasses(collectClasses(trees))) : "" };
}

/** GET /api/host/patches */
export async function getHostPatches(_request: Request, env: Env): Promise<Response> {
  return Response.json(await withCss(await loadPatches(env)));
}

/** PUT /api/host/patches: replaces the whole list (the SDK owns ordering and removal). */
export async function putHostPatches(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request, HostPatchesSchema);
  await patchStore(env).putCached(KEY, JSON.stringify(body));
  return Response.json(await withCss(body.patches));
}

/** POST /api/host/edit */
export async function postHostEdit(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request, HostEditRequestSchema);
  return Response.json(await editHost(env, body, listTools(), styles));
}

/**
 * POST /api/host/data: runs a saved customization's sources through the gatekeeper. Only saved
 * patches run, so a page can't ask the server to call arbitrary tools.
 */
export async function postHostData(request: Request, env: Env): Promise<Response> {
  const { id, route } = await readJson(request, HostDataRequestSchema);
  const patch = (await loadPatches(env)).find((p) => p.id === id);
  if (!patch || !("block" in patch)) throw new HttpError(404, `No customization "${id}"`);
  const results = await runHostSources(patch.block, route);
  const body: HostDataResponse = {
    inputs: Object.fromEntries(Object.entries(results).map(([alias, r]) => [alias, { status: r.status, data: r.data, fetchedAt: r.fetchedAt, error: r.error }])),
  };
  return Response.json(body);
}

/*
 * Host paths the host doesn't route, each backed by a generated page: one map per user, keyed by
 * route pattern ("/:accountId/projects" is one page for every account; a path with no params is
 * its own exact key).
 */
const ROUTES_KEY = "host-routes";

async function loadRoutes(env: Env): Promise<Record<string, string>> {
  const json = await patchStore(env).getCached(ROUTES_KEY);
  const parsed: unknown = json ? JSON.parse(json) : {};
  return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {};
}

const segmentCount = (path: string) => path.split("/").filter(Boolean).length;
const trimSlash = (path: string) => (path.length > 1 ? path.replace(/\/+$/, "") : path);

/** "/:accountId/team-projects" → "Team projects" (placeholders don't name a page). */
function titleFromPath(path: string): string {
  const last = decodeURIComponent(path.split("/").filter((segment) => segment && !segment.startsWith(":")).pop() ?? "");
  const words = last.replace(/[-_]+/g, " ").trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : "Untitled page";
}

/** The pattern to remember an exact-path entry under, given the request's pattern ("key" if it can't be upgraded). */
function upgradedKey(key: string, pattern: string, basePath: string): string {
  if (hasRouteParams(key) || basePath !== key) return key;
  const count = segmentCount(key);
  const candidate = `/${pattern.split("/").filter(Boolean).slice(0, count).join("/")}`;
  return hasRouteParams(candidate) && matchRoute(candidate, basePath) ? candidate : key;
}

/**
 * POST /api/host/routes: the page for a path (the longest registered pattern it falls under),
 * created blank the first time. A page the user deleted is created again.
 */
export async function resolveHostRoute(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request, HostRouteRequestSchema);
  const path = trimSlash(body.path);
  // A pattern the path doesn't match is ignored: the page is remembered under the exact path.
  const requested = body.pattern ? trimSlash(body.pattern) : path;
  const pattern = matchRoute(requested, path) ? requested : path;
  const routes = await loadRoutes(env);
  const hit = Object.keys(routes)
    .flatMap((key) => {
      const matched = matchRoutePrefix(key, path);
      return matched ? [{ key, basePath: matched.basePath }] : [];
    })
    .sort((a, b) => segmentCount(b.key) - segmentCount(a.key))[0];
  if (hit && (await directory(env).has(routes[hit.key]!))) {
    const id = routes[hit.key]!;
    // A page remembered under an exact path before the host reported route params: from here on
    // it's the same page under every value of them (only when the path is the page itself).
    const upgraded = upgradedKey(hit.key, pattern, hit.basePath);
    if (upgraded !== hit.key) {
      const { [hit.key]: _old, ...rest } = routes;
      await patchStore(env).putCached(ROUTES_KEY, JSON.stringify({ ...rest, [upgraded]: id }));
    }
    return Response.json({ id, basePath: hit.basePath, pattern: upgraded, title: titleFromPath(upgraded) } satisfies HostRouteResponse);
  }
  const key = hit?.key ?? pattern;
  const basePath = hit?.basePath ?? path;
  const title = titleFromPath(key);
  const id = await createWorkspaceFrom(env, blankWorkspace(title));
  await patchStore(env).putCached(ROUTES_KEY, JSON.stringify({ ...routes, [key]: id }));
  return Response.json({ id, basePath, pattern: key, title } satisfies HostRouteResponse);
}
