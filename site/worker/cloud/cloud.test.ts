import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { createUserToken, verifyUserToken } from "../../../shared/auth/userToken";
import { stateFor, userFromState } from "../../../worker/connections/oauthState";
import type { Bindings } from "../../../worker/env";
import { createDashboardApi } from "./dashboardApi";
import { localDirectory } from "./directory";
import { createManagedApi, managedSession } from "./managedApi";
import { sqliteSql } from "./sqliteForTests";
import type { KeyTarget, Project } from "./types";

const SITE = "https://intent-ui.com";
const APP = "https://app.example.com";

/** Stands in for Anthropic: keys ending in "bad" are refused. */
const checkKey = async (key: string) => (key.endsWith("bad") ? "Anthropic didn't accept that key." : null);

function dashboard() {
  const db = new Database(":memory:");
  const directory = localDirectory(sqliteSql(db), "test-master-secret");
  const api = createDashboardApi(directory, checkKey);
  let cookie = "";
  const call = async (method: string, path: string, body?: unknown, origin = SITE) => {
    const response = (await api(
      new Request(`${SITE}/api/cloud${path}`, {
        method,
        headers: { origin, cookie, ...(body ? { "content-type": "application/json" } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      }),
    ))!;
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0]!;
    return { status: response.status, json: (await response.json()) as Record<string, unknown> & Project & Project[] };
  };
  return { db, directory, call };
}

describe("user tokens", () => {
  test("round-trip, and refuse other keys, tampering and expiry", async () => {
    const token = await createUserToken({ secretKey: "sk_live_a", userId: "user-7" });
    expect(await verifyUserToken(token, "sk_live_a")).toEqual({ userId: "user-7" });
    expect(await verifyUserToken(token, "sk_live_b")).toBeNull();
    const [h, p, s] = token.split(".");
    const forged = btoa(JSON.stringify({ sub: "admin", exp: 9e9 })).replace(/=+$/, "");
    expect(await verifyUserToken(`${h}.${forged}.${s}`, "sk_live_a")).toBeNull();
    expect(await verifyUserToken(`${h}.${p}.${s}`, "sk_live_a", Date.now() + 3_600_000)).toBeNull();
    await expect(createUserToken({ secretKey: "pk_live_x", userId: "u" })).rejects.toThrow(/secret key/);
  });

  test("OAuth state carries its user", () => {
    expect(userFromState(stateFor("proj_1/u/ana", "r4nd0m"))).toBe("proj_1/u/ana");
    expect(userFromState("no-dot")).toBeNull();
  });
});

describe("dashboard API", () => {
  test("sign up, log out, log in, and the account's projects", async () => {
    const { call } = dashboard();
    expect((await call("POST", "/signup", { email: "Ana@Example.com", password: "short" })).status).toBe(400);
    const signedUp = await call("POST", "/signup", { email: "Ana@Example.com", password: "correct horse battery" });
    expect(signedUp.status).toBe(200);
    expect((await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" })).status).toBe(409);
    const projects = (await call("GET", "/projects")).json;
    expect(projects).toHaveLength(1);
    expect(projects[0]!.keys[0]!.key).toMatch(/^pk_live_[A-Za-z0-9]{24}$/);
    await call("POST", "/logout", {});
    expect((await call("GET", "/me")).status).toBe(401);
    expect((await call("POST", "/login", { email: "ana@example.com", password: "wrong password!" })).status).toBe(401);
    expect((await call("POST", "/login", { email: "ana@example.com", password: "correct horse battery" })).status).toBe(200);
    expect((await call("GET", "/me")).json.account).toMatchObject({ email: "ana@example.com" });
  });

  test("projects: origins, keys, secret; other accounts and other sites are refused", async () => {
    const ana = dashboard();
    await ana.call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await ana.call("GET", "/projects")).json as Project[];
    const id = project!.id;
    expect((await ana.call("PUT", `/projects/${id}`, { allowedOrigins: ["ftp://x"] })).status).toBe(400);
    const updated = (await ana.call("PUT", `/projects/${id}`, { allowedOrigins: [`${APP}/some/path`, "http://localhost:5173"] })).json;
    expect(updated.allowedOrigins).toEqual([APP, "http://localhost:5173"]);
    const key = (await ana.call("POST", `/projects/${id}/keys`, {})).json;
    expect((await ana.call("DELETE", `/projects/${id}/keys/${key.id}`)).status).toBe(200);
    const secret = (await ana.call("POST", `/projects/${id}/secret`, {})).json.secret as string;
    expect(secret).toMatch(/^sk_live_/);
    expect((await ana.directory.keyTarget(key.key as string))).toBeNull(); // revoked
    expect((await ana.call("PUT", `/projects/${id}`, { name: "x" }, "https://evil.test")).status).toBe(403);

    // A second account in the same directory can't see Ana's project.
    const api = createDashboardApi(ana.directory);
    const signup = await api(new Request(`${SITE}/api/cloud/signup`, { method: "POST", headers: { origin: SITE, "content-type": "application/json" }, body: JSON.stringify({ email: "bo@example.com", password: "another long one" }) }));
    const bo = signup!.headers.get("set-cookie")!.split(";")[0]!;
    const peek = await api(new Request(`${SITE}/api/cloud/projects/${id}`, { headers: { cookie: bo } }));
    expect(peek!.status).toBe(404);
  });
});

describe("Anthropic keys", () => {
  test("every project brings its own key, stored encrypted and never shown again", async () => {
    const { db, directory, call } = dashboard();
    await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await call("GET", "/projects")).json as Project[];
    const id = project!.id;
    expect(project!.anthropicKey).toBeNull();
    expect((await call("PUT", `/projects/${id}/anthropic-key`, { key: "not-a-key" })).status).toBe(400);
    const refused = await call("PUT", `/projects/${id}/anthropic-key`, { key: "sk-ant-api03-bad" });
    expect(refused.status).toBe(400);
    expect(refused.json.error).toContain("didn't accept");
    const saved = (await call("PUT", `/projects/${id}/anthropic-key`, { key: "sk-ant-api03-secretvalue-a1b2" })).json;
    expect(saved.anthropicKey).toMatchObject({ hint: "a1b2" });
    expect(JSON.stringify(saved)).not.toContain("secretvalue");
    expect(JSON.stringify(db.query("SELECT * FROM projects").all())).not.toContain("secretvalue");
    const key = saved.keys[0]!.key;
    expect((await directory.keyTarget(key))?.anthropicKey).toBe("sk-ant-api03-secretvalue-a1b2");
    expect((await call("DELETE", `/projects/${id}/anthropic-key`)).json.anthropicKey).toBeNull();
    expect((await directory.keyTarget(key))?.anthropicKey).toBeNull();
  });

  test("model and daily limit are the project's to set", async () => {
    const { call } = dashboard();
    await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await call("GET", "/projects")).json as Project[];
    const updated = (await call("PUT", `/projects/${project!.id}`, { model: "claude-sonnet-5", dailyGenerationLimit: 1000 })).json;
    expect(updated).toMatchObject({ model: "claude-sonnet-5", dailyGenerationLimit: 1000 });
    expect((await call("PUT", `/projects/${project!.id}`, { dailyGenerationLimit: 0 })).status).toBe(400);
    expect((await call("PUT", `/projects/${project!.id}`, { model: "Robert'); DROP TABLE" })).status).toBe(400);
    expect((await call("PUT", `/projects/${project!.id}`, { model: null })).json.model).toBeNull();
  });
});

describe("managed API", () => {
  const target: KeyTarget = { projectId: "proj_1", allowedOrigins: [APP], allowAnonymous: true, secret: "sk_live_s3cret", anthropicKey: null, model: null, connections: "all", design: null, brandTokens: {} };
  const request = (headers: Record<string, string>) => new Request(`${SITE}/v1/pk_live_abc/workspaces`, { headers });
  const anon = "a".repeat(32);

  test("sessions: allowed origins, anonymous ids, user tokens", async () => {
    await expect(managedSession(request({ origin: "https://evil.test", "x-intent-ui-anonymous": anon }), target)).rejects.toMatchObject({ status: 403 });
    await expect(managedSession(request({ "x-intent-ui-anonymous": anon }), target)).rejects.toMatchObject({ status: 403 });
    expect(await managedSession(request({ origin: APP, "x-intent-ui-anonymous": anon }), target)).toEqual({ userId: `proj_1/a/${anon}` });
    await expect(managedSession(request({ origin: APP, "x-intent-ui-anonymous": anon }), { ...target, allowAnonymous: false })).rejects.toMatchObject({ status: 401 });
    const token = await createUserToken({ secretKey: "sk_live_s3cret", userId: "ana" });
    expect(await managedSession(request({ origin: APP, authorization: `Bearer ${token}` }), target)).toEqual({ userId: "proj_1/u/ana" });
    const other = await createUserToken({ secretKey: "sk_live_other", userId: "ana" });
    await expect(managedSession(request({ origin: APP, authorization: `Bearer ${other}` }), target)).rejects.toMatchObject({ status: 401 });
  });

  test("keys: unknown keys, readable errors for other origins, preflights", async () => {
    const { directory, call } = dashboard();
    await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await call("GET", "/projects")).json as Project[];
    await call("PUT", `/projects/${project!.id}`, { allowedOrigins: [APP] });
    const key = project!.keys[0]!.key;
    const managed = createManagedApi(() => directory);
    const env = {} as Bindings;

    expect(await managed(new Request(`${SITE}/somewhere-else`), env)).toBeNull();
    const unknown = await managed(new Request(`${SITE}/v1/pk_live_nope/workspaces`, { headers: { origin: APP } }), env);
    expect(unknown!.status).toBe(401);
    const preflight = await managed(new Request(`${SITE}/v1/${key}/workspaces`, { method: "OPTIONS", headers: { origin: "https://evil.test" } }), env);
    expect(preflight!.status).toBe(204);
    const evil = await managed(new Request(`${SITE}/v1/${key}/workspaces`, { headers: { origin: "https://evil.test", "x-intent-ui-anonymous": anon } }), env);
    expect(evil!.status).toBe(403);
    expect(evil!.headers.get("access-control-allow-origin")).toBe("https://evil.test");
    expect(((await evil!.json()) as { error: string }).error).toContain("allowed origins");

    // Generation needs the project's own Anthropic key: there's no shared one.
    const generate = await managed(
      new Request(`${SITE}/v1/${key}/intents/materialize`, { method: "POST", headers: { origin: APP, "x-intent-ui-anonymous": anon, "content-type": "application/json" }, body: "{}" }),
      env,
    );
    expect(generate!.status).toBe(402);
    expect(((await generate!.json()) as { error: string }).error).toContain("Anthropic API key");
  });

  test("design rules: saved as written, versions kept, size capped, served to the managed API", async () => {
    const { directory, call } = dashboard();
    await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await call("GET", "/projects")).json as Project[];
    const path = `/projects/${project!.id}/design`;
    expect((await call("GET", path)).json).toEqual({ text: "", updatedAt: null, versions: [] });
    await call("PUT", path, { design: "# Acme\n<!-- for us -->\n- h1 then subtitle" });
    const second = (await call("PUT", path, { design: "# Acme\n- h1 then subtitle\n- sortable tables" })).json;
    expect(second.text).toContain("sortable tables");
    expect(second.versions.map((v: { text: string }) => v.text)).toEqual(["# Acme\n<!-- for us -->\n- h1 then subtitle"]);
    expect((await call("PUT", path, { design: "x".repeat(12_001) })).status).toBe(400);
    expect((await call("GET", `/projects/${project!.id}`)).json.design.characters).toBeGreaterThan(0);
    expect((await directory.keyTarget(project!.keys[0]!.key))?.design).toContain("sortable tables");
  });

  test("brand tokens: validated, saved and served to the provider", async () => {
    const { directory, call } = dashboard();
    await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await call("GET", "/projects")).json as Project[];
    expect(project!.brandTokens).toEqual({});
    const mapping = { "--color-kumo-brand": "--acme-purple", "--text-color-kumo-link": "--acme-link" };
    expect((await call("PUT", `/projects/${project!.id}`, { allowedOrigins: [APP], brandTokens: mapping })).json.brandTokens).toEqual(mapping);
    expect((await call("PUT", `/projects/${project!.id}`, { brandTokens: { "--color-kumo-brand": "#fff" } })).status).toBe(400);
    expect((await call("PUT", `/projects/${project!.id}`, { brandTokens: { "--not-kumo": "--x" } })).status).toBe(400);
    const managed = createManagedApi(() => directory);
    const capabilities = await managed(new Request(`${SITE}/v1/${project!.keys[0]!.key}/capabilities`, { headers: { origin: APP, "x-intent-ui-anonymous": anon } }), {} as Bindings);
    expect(((await capabilities!.json()) as { brandTokens: unknown }).brandTokens).toEqual(mapping);
  });

  test("a project can allow only its site's own tools", async () => {
    const { directory, call } = dashboard();
    await call("POST", "/signup", { email: "ana@example.com", password: "correct horse battery" });
    const [project] = (await call("GET", "/projects")).json as Project[];
    expect(project!.connections).toBe("all");
    expect((await call("PUT", `/projects/${project!.id}`, { allowedOrigins: [APP], connections: "page" })).json.connections).toBe("page");
    const key = project!.keys[0]!.key;
    expect((await directory.keyTarget(key))?.connections).toBe("page");
    const managed = createManagedApi(() => directory);
    const headers = { origin: APP, "x-intent-ui-anonymous": anon };
    const capabilities = await managed(new Request(`${SITE}/v1/${key}/capabilities`, { headers }), {} as Bindings);
    expect(await capabilities!.json()).toEqual({ connections: "page", brandTokens: {} });
    const connections = await managed(new Request(`${SITE}/v1/${key}/connections`, { headers }), {} as Bindings);
    expect(connections!.status).toBe(403);
  });
});
