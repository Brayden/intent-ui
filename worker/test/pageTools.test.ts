import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { isReadOnlyPageTool, needsConfirmation, PAGE_SESSION_HEADER, type PageSocketOut } from "../../shared/api";
import { pageConnection } from "../connections/page";
import type { Bindings, Env } from "../env";
import { createIntentUIHandler } from "../handler";
import { PageSockets } from "../store/pageSockets";

/** Durable Object SQL on bun:sqlite. */
function sql(): SqlStorage {
  const db = new Database(":memory:");
  return {
    exec(query: string, ...bindings: unknown[]) {
      const rows = db.query(query).all(...(bindings as never[]));
      return { toArray: () => rows };
    },
  } as unknown as SqlStorage;
}

/** A tab's socket: records what the server sent. */
class FakeSocket {
  sent: PageSocketOut[] = [];
  send(message: string) {
    this.sent.push(JSON.parse(message) as PageSocketOut);
  }
}

function sockets() {
  const open = new Map<string, FakeSocket[]>();
  const tags = new Map<FakeSocket, string>();
  const pages = new PageSockets({
    sql: sql(),
    getWebSockets: (tag) => (open.get(tag) ?? []) as unknown as WebSocket[],
    getTags: (socket) => [tags.get(socket as unknown as FakeSocket) ?? ""],
  });
  const connect = (session: string) => {
    const socket = new FakeSocket();
    open.set(session, [socket]);
    tags.set(socket, session);
    return socket;
  };
  const disconnect = (session: string, socket: FakeSocket) => {
    open.set(session, []);
    pages.closed(socket as unknown as WebSocket);
  };
  const say = (socket: FakeSocket, message: unknown) => pages.receive(socket as unknown as WebSocket, JSON.stringify(message));
  return { pages, connect, disconnect, say };
}

const listZones = { name: "list_zones", description: "The account's zones", inputSchema: { type: "object" }, annotations: { readOnlyHint: true } };
const purge = { name: "purge_cache", description: "Purge a zone's cache", annotations: { consequentialHint: true } };

describe("the read/write rule for page tools", () => {
  test("follows the page's hints, else the name", () => {
    expect(isReadOnlyPageTool(listZones)).toBe(true);
    expect(isReadOnlyPageTool({ name: "get_user" })).toBe(true);
    expect(isReadOnlyPageTool({ name: "get_user", annotations: { readOnlyHint: false } })).toBe(false);
    expect(isReadOnlyPageTool(purge)).toBe(false);
    expect(needsConfirmation(purge)).toBe(true);
    expect(needsConfirmation({ name: "rename_zone" })).toBe(false);
  });
});

describe("page sockets", () => {
  test("a ticket's secret works once", () => {
    const { pages } = sockets();
    const { session, secret } = pages.open();
    expect(pages.claim(session, "wrong")).toBe(false);
    expect(pages.claim(session, secret)).toBe(true);
    expect(pages.claim(session, secret)).toBe(false);
    // A reconnect keeps the session and gets a new secret.
    const again = pages.open(session);
    expect(again.session).toBe(session);
    expect(pages.claim(session, again.secret)).toBe(true);
  });

  test("keeps the tools a tab describes", () => {
    const { pages, connect, say } = sockets();
    const { session } = pages.open();
    const socket = connect(session);
    say(socket, { type: "tools", site: "dash.example.com", tools: [listZones] });
    const found = pages.tools(session);
    expect(found?.site).toBe("dash.example.com");
    expect(found?.connected).toBe(true);
    expect(JSON.parse(found?.tools ?? "[]")[0].name).toBe("list_zones");
    say(socket, { type: "tools", site: "x", tools: [{ name: "bad name!" }] }); // invalid: ignored
    expect(pages.tools(session)?.site).toBe("dash.example.com");
  });

  test("runs a call in the tab and returns its result", async () => {
    const { pages, connect, say } = sockets();
    const { session } = pages.open();
    const socket = connect(session);
    const call = pages.call(session, "list_zones", JSON.stringify({ page: 1 }));
    expect(socket.sent[0]).toMatchObject({ type: "call", tool: "list_zones", args: { page: 1 } });
    say(socket, { type: "result", id: socket.sent[0]?.id, ok: true, result: [{ name: "example.com" }] });
    expect(JSON.parse(await call)).toEqual([{ name: "example.com" }]);
  });

  test("fails clearly: tool errors, no tab, a tab that leaves, no answer", async () => {
    const { pages, connect, disconnect, say } = sockets();
    const { session } = pages.open();
    await expect(pages.call(session, "list_zones", "{}")).rejects.toThrow(/isn't connected/);
    const socket = connect(session);
    const failing = pages.call(session, "list_zones", "{}");
    say(socket, { type: "result", id: socket.sent[0]?.id, ok: false, error: "Not signed in" });
    await expect(failing).rejects.toThrow("Not signed in");
    const leaving = pages.call(session, "list_zones", "{}");
    disconnect(session, socket);
    await expect(leaving).rejects.toThrow(/closed/);
    connect(session);
    await expect(pages.call(session, "list_zones", "{}", 20)).rejects.toThrow(/didn't answer/);
  });
});

describe("the page connection", () => {
  const envWith = (pages: PageSockets, session: string | null) =>
    ({
      user: "u1",
      pageSession: session,
      CONNECTIONS: {
        idFromName: () => "id",
        get: () => ({
          pageTools: async (s: string) => pages.tools(s),
          callPageTool: (s: string, tool: string, args: string) => pages.call(s, tool, args),
        }),
      },
    }) as unknown as Env;

  test("offers the tab's tools; reads run in the tab, writes are refused", async () => {
    const { pages, connect, say } = sockets();
    const { session } = pages.open();
    const socket = connect(session);
    say(socket, { type: "tools", site: "dash.example.com", tools: [listZones, purge] });
    const page = await pageConnection(envWith(pages, session));
    expect(page?.id).toBe("page");
    expect(page?.name).toBe("dash.example.com");
    expect(page?.tools.map((tool) => [tool.name, tool.readOnly, tool.destructive])).toEqual([
      ["list_zones", true, false],
      ["purge_cache", false, true],
    ]);
    const read = page!.call("list_zones", {});
    say(socket, { type: "result", id: socket.sent[0]?.id, ok: true, result: { zones: 2 } });
    expect(await read).toEqual({ zones: 2 });
    await expect(page!.call("purge_cache", {})).rejects.toThrow(/clicks/);
    expect(socket.sent).toHaveLength(1);
  });

  test("is absent without a page session", async () => {
    const { pages } = sockets();
    expect(await pageConnection(envWith(pages, null))).toBeNull();
    expect(await pageConnection(envWith(pages, "0".repeat(32)))).toBeNull();
  });
});

describe("the handler's connections policy", () => {
  const env = {} as Bindings;
  const url = (path: string) => `https://app.example.com/intent-ui/api${path}`;
  const handler = (connections?: "all" | "page") => createIntentUIHandler({ session: () => ({ userId: "u1" }), connections });

  test("says what the client may offer", async () => {
    expect(await (await handler()(new Request(url("/capabilities")), env))?.json()).toEqual({ connections: "all", brandTokens: {} });
    expect(await (await handler("page")(new Request(url("/capabilities")), env))?.json()).toEqual({ connections: "page", brandTokens: {} });
  });

  test("refuses outside connections and research when only the page's data is allowed", async () => {
    const page = handler("page");
    expect((await page(new Request(url("/connections")), env))?.status).toBe(403);
    expect((await page(new Request(url("/connections/github/activity")), env))?.status).toBe(403);
    const research = new Request(url("/workspaces/w1/sources/s1/research"), { method: "POST", headers: { origin: "https://app.example.com" } });
    expect((await page(research, env))?.status).toBe(403);
  });

  test("opens page sockets only for the app's own pages", async () => {
    const socket = (origin?: string) =>
      new Request(url(`/page/socket?ticket=dTE.abc.def`), { headers: { upgrade: "websocket", ...(origin ? { origin } : {}) } });
    expect((await handler()(socket("https://evil.test"), env))?.status).toBe(403);
    expect((await handler()(socket(), env))?.status).toBe(403);
  });

  test("ignores a page header that isn't a session id", async () => {
    const response = await handler()(new Request(url("/capabilities"), { headers: { [PAGE_SESSION_HEADER]: "../../etc" } }), env);
    expect(response?.status).toBe(200);
  });
});
