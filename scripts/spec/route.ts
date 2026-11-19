/**
 * Route patterns for host apps (shared/route.ts): matching, prefixes, pattern creation, and link
 * filling. `npm run spec:route`; part of `spec:check`.
 */
import assert from "node:assert/strict";
import { blankWorkspace, type Workspace } from "../../shared/spec";
import { bindRouteArgs, fillRoute, hasRouteParams, matchRoute, matchRoutePrefix, routePattern, routeTemplate, scopeOf } from "../../shared/route";
import { computePage } from "../../worker/data/views";

// matchRoute: ":name" segments capture, everything else is literal, segment counts must agree.
assert.deepEqual(matchRoute("/:accountId/home", "/abc/home"), { accountId: "abc" });
assert.deepEqual(matchRoute("/:accountId/home", "/abc/home/"), { accountId: "abc" });
assert.equal(matchRoute("/:accountId/home", "/abc/other"), null);
assert.equal(matchRoute("/:accountId/home", "/abc/home/x"), null);
assert.deepEqual(matchRoute("/a/b", "/a/b"), {});
assert.deepEqual(matchRoute("/:a/x", "/a%20b/x"), { a: "a b" });

// matchRoutePrefix: a generated page's sub-pages resolve to it, with the concrete base path.
assert.deepEqual(matchRoutePrefix("/:accountId/projects", "/z9/projects/team/x"), { params: { accountId: "z9" }, basePath: "/z9/projects" });
assert.equal(matchRoutePrefix("/:accountId/projects", "/z9/other"), null);
assert.equal(matchRoutePrefix("/:accountId/projects", "/z9"), null);

// routePattern: segments equal to a param's value become placeholders.
assert.equal(routePattern("/abc/home", { accountId: "abc" }), "/:accountId/home");
assert.equal(routePattern("/abc/zone.com/dns", { accountId: "abc", zoneName: "zone.com" }), "/:accountId/:zoneName/dns");
assert.equal(routePattern("/abc/home", {}), "/abc/home");
assert.equal(routeTemplate("/abc/projects?tab=1#top", { accountId: "abc" }), "/:accountId/projects?tab=1#top");

// fillRoute: placeholders are filled (and encoded); unknown ones are left visible.
assert.equal(fillRoute("/:accountId/projects?x=1", { accountId: "q r" }), "/q%20r/projects?x=1");
assert.equal(fillRoute("/:nope/projects", { accountId: "a" }), "/:nope/projects");

// scopeOf: how a patch's `page` reads.
assert.deepEqual([scopeOf(undefined), scopeOf("/:a/b"), scopeOf("/a/b")], ["everywhere", "route", "page"]);
assert.equal(hasRouteParams("/:a/b"), true);
assert.equal(hasRouteParams("/a/b"), false);

// bindRouteArgs: omitted string args named like a route param are filled; explicit ones never change.
const schema = { properties: { account_id: { type: "string" }, code: { type: "string" }, limit: { type: "integer" }, accountid: { type: "string" } } };
assert.deepEqual(bindRouteArgs({ code: "x" }, { properties: { account_id: { type: "string" }, code: { type: "string" } } }, { accountId: "A" }), { code: "x", account_id: "A" });
assert.deepEqual(bindRouteArgs({ account_id: "mine" }, schema, { accountId: "A" }), { account_id: "mine", accountid: "A" });
assert.deepEqual(bindRouteArgs({}, { properties: { limit: { type: "integer" } } }, { limit: "5" }), {}, "non-string parameters are left alone");
assert.deepEqual(bindRouteArgs({}, { properties: { zone_id: { type: "string" } } }, { zoneName: "z.com" }), {}, "different names don't match");
assert.deepEqual(bindRouteArgs({}, { properties: { account_id: { type: "string" } } }, { accountId: "A", account_id: "B" }), {}, "ambiguous names are skipped");
assert.deepEqual(bindRouteArgs({ a: 1 }, undefined, { accountId: "A" }), { a: 1 });

// Data follows the host's route params: `$route` in args and views, reloaded per value; the page's own params win.
const workspace = {
  ...blankWorkspace("t"),
  sources: { s: { kind: "tool", id: "s", connection: "c", tool: "t", args: { account: { expr: "$route.accountId" }, fixed: "x" }, normalize: "$", schema: {} } },
  blocks: {
    b: { id: "b", page: "home", slot: "main", order: 0, frame: { style: "plain", title: false, sources: false, freshness: false }, inputs: { r: "s" }, view: { expr: "{ 'seen': $r.account, 'fromView': $route.accountId }", schema: {} }, root: "n", nodes: {}, ui: {} },
  },
} as unknown as Workspace;
const calls: Record<string, unknown>[] = [];
const callTool = async (_connection: string, _tool: string, args: Record<string, unknown>) => (calls.push(args), { account: args.account });
const load = async (hostRoute: Record<string, string>, route: Record<string, string> = {}) => JSON.parse(JSON.stringify((await computePage(workspace, "home", route, { callTool, hostRoute })).views.b?.data));
assert.deepEqual(await load({ accountId: "A" }), { seen: "A", fromView: "A" });
assert.deepEqual(await load({ accountId: "B" }), { seen: "B", fromView: "B" });
assert.deepEqual(await load({ accountId: "H" }, { accountId: "P" }), { seen: "P", fromView: "P" }, "the page's own params win");
assert.equal(calls.length, 3);

console.log("route patterns ok");
