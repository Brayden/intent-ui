import { DurableObject } from "cloudflare:workers";
import type { Bindings } from "../env";
import { PageSockets } from "./pageSockets";

const PENDING_TTL_MS = 15 * 60 * 1000;
const MAX_ACTIVITY = 2000;

/**
 * A user's data connections (ADR 0014): each connection's config, credentials, cached tools and
 * tool policy (as one JSON document), in-flight OAuth sign-ins, and the gatekeeper's activity
 * log. Credentials stay here and in the Worker; they never reach the browser or the model.
 * It also holds the user's open tabs that expose page tools, one WebSocket each (ADR 0020).
 * Logic lives in `connections/service.ts`; this is storage. Values cross RPC as JSON strings.
 */
export class ConnectionsStore extends DurableObject<Bindings> {
  private readonly sql: SqlStorage;
  private readonly pages: PageSockets;

  constructor(ctx: DurableObjectState, env: Bindings) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.pages = new PageSockets({ sql: this.sql, getWebSockets: (tag) => ctx.getWebSockets(tag), getTags: (socket) => ctx.getTags(socket) });
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS connections (id TEXT PRIMARY KEY, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS pending (state TEXT PRIMARY KEY, json TEXT NOT NULL, created_at INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS activity (seq INTEGER PRIMARY KEY AUTOINCREMENT, connection TEXT NOT NULL, json TEXT NOT NULL);
    `);
  }

  list(): string[] {
    return this.sql.exec<{ json: string }>("SELECT json FROM connections ORDER BY id").toArray().map((row) => row.json);
  }

  get(id: string): string | null {
    return this.sql.exec<{ json: string }>("SELECT json FROM connections WHERE id = ?", id).toArray()[0]?.json ?? null;
  }

  put(id: string, json: string): void {
    this.sql.exec("INSERT INTO connections (id, json) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json", id, json);
  }

  remove(id: string): void {
    this.sql.exec("DELETE FROM connections WHERE id = ?", id);
    this.sql.exec("DELETE FROM activity WHERE connection = ?", id);
  }

  /** Remembers an OAuth sign-in in progress, keyed by its `state`. */
  putPending(state: string, json: string): void {
    this.sql.exec("DELETE FROM pending WHERE created_at < ?", Date.now() - PENDING_TTL_MS);
    this.sql.exec("INSERT INTO pending (state, json, created_at) VALUES (?, ?, ?)", state, json, Date.now());
  }

  /** Returns and forgets a sign-in by `state` (each can be completed once), if it hasn't expired. */
  takePending(state: string): string | null {
    const row = this.sql.exec<{ json: string; created_at: number }>("SELECT json, created_at FROM pending WHERE state = ?", state).toArray()[0];
    this.sql.exec("DELETE FROM pending WHERE state = ?", state);
    return row && row.created_at >= Date.now() - PENDING_TTL_MS ? row.json : null;
  }

  logActivity(connection: string, json: string): void {
    this.sql.exec("INSERT INTO activity (connection, json) VALUES (?, ?)", connection, json);
    this.sql.exec("DELETE FROM activity WHERE seq <= (SELECT MAX(seq) FROM activity) - ?", MAX_ACTIVITY);
  }

  activity(connection: string, limit: number): string[] {
    return this.sql
      .exec<{ json: string }>("SELECT json FROM activity WHERE connection = ? ORDER BY seq DESC LIMIT ?", connection, limit)
      .toArray()
      .map((row) => row.json);
  }

  /** A tab's page session (ADR 0020): its id and the single-use secret for its socket. */
  openPageSession(existing?: string): { session: string; secret: string } {
    return this.pages.open(existing);
  }

  /** The session's tools as JSON, and whether its tab is connected. */
  pageTools(session: string): { site: string; tools: string; connected: boolean } | null {
    return this.pages.tools(session);
  }

  /** Runs a read-only page tool in the session's tab; its result as JSON. */
  callPageTool(session: string, tool: string, argsJson: string): Promise<string> {
    return this.pages.call(session, tool, argsJson);
  }

  /** The tab's WebSocket (the Worker checked the user; `session` and `secret` come from the ticket). */
  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const session = url.searchParams.get("session") ?? "";
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") return new Response("Expected a WebSocket", { status: 426 });
    if (!this.pages.claim(session, url.searchParams.get("secret") ?? "")) return new Response("This page session expired; reconnect", { status: 403 });
    // One socket per session: a reconnect replaces the old one.
    for (const old of this.ctx.getWebSockets(session)) old.close(1000, "Replaced by a new connection");
    const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
    this.ctx.acceptWebSocket(server, [session]);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket: WebSocket, message: string | ArrayBuffer): void {
    this.pages.receive(socket, message);
  }

  webSocketClose(socket: WebSocket, code: number): void {
    this.pages.closed(socket);
    try {
      socket.close([1005, 1006, 1015].includes(code) ? 1000 : code, "Closed");
    } catch {
      // Already closed.
    }
  }

  webSocketError(socket: WebSocket): void {
    this.pages.closed(socket);
  }
}
