import { PAGE_CALL_TIMEOUT_MS, PageSocketInSchema, type PageSocketOut } from "../../shared/api";

/*
 * The browser side of page tools (ADR 0020), held in the user's ConnectionsStore: each tab with
 * page tools has a session (id + single-use secret for its socket), its tools' descriptions, and
 * one WebSocket. Calls go out over the socket and wait for the matching result. Kept apart from the
 * Durable Object so tests can drive it with fake sockets and SQL.
 */

/** The bits of the Durable Object this needs (its SQL, and the hibernation WebSocket API). */
export type SocketHost = {
  sql: SqlStorage;
  getWebSockets(tag: string): WebSocket[];
  getTags(socket: WebSocket): string[];
};

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const randomId = (bytes = 16) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (byte) => byte.toString(16).padStart(2, "0")).join("");

type Pending = { resolve: (json: string) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };

export class PageSockets {
  private readonly pending = new Map<string, Pending>();

  constructor(private readonly host: SocketHost) {
    host.sql.exec(`CREATE TABLE IF NOT EXISTS page_sessions (
      session TEXT PRIMARY KEY, secret TEXT, site TEXT NOT NULL DEFAULT '', tools TEXT NOT NULL DEFAULT '[]', seen_at INTEGER NOT NULL
    )`);
  }

  /** Starts a session, or gives an existing one a new secret (a reconnect). Returns its id and secret. */
  open(existing?: string): { session: string; secret: string } {
    this.host.sql.exec("DELETE FROM page_sessions WHERE seen_at < ?", Date.now() - SESSION_TTL_MS);
    const known = existing && this.host.sql.exec("SELECT session FROM page_sessions WHERE session = ?", existing).toArray().length > 0;
    const session = known ? existing : randomId();
    const secret = randomId();
    this.host.sql.exec(
      "INSERT INTO page_sessions (session, secret, seen_at) VALUES (?, ?, ?) ON CONFLICT(session) DO UPDATE SET secret = excluded.secret, seen_at = excluded.seen_at",
      session,
      secret,
      Date.now(),
    );
    return { session, secret };
  }

  /** Spends a session's secret: true once per secret. */
  claim(session: string, secret: string): boolean {
    const row = this.host.sql.exec<{ secret: string | null }>("SELECT secret FROM page_sessions WHERE session = ?", session).toArray()[0];
    if (!row?.secret || row.secret !== secret) return false;
    this.host.sql.exec("UPDATE page_sessions SET secret = NULL, seen_at = ? WHERE session = ?", Date.now(), session);
    return true;
  }

  /** A message from a tab: its tools, or a call's result. */
  receive(socket: WebSocket, message: string | ArrayBuffer): void {
    const session = this.host.getTags(socket)[0];
    if (!session || typeof message !== "string") return;
    let json: unknown;
    try {
      json = JSON.parse(message);
    } catch {
      return;
    }
    const parsed = PageSocketInSchema.safeParse(json);
    if (!parsed.success) return;
    const event = parsed.data;
    if (event.type === "tools") {
      this.host.sql.exec("UPDATE page_sessions SET site = ?, tools = ?, seen_at = ? WHERE session = ?", event.site, JSON.stringify(event.tools), Date.now(), session);
      return;
    }
    const waiting = this.pending.get(`${session}:${event.id}`);
    if (!waiting) return;
    this.pending.delete(`${session}:${event.id}`);
    clearTimeout(waiting.timer);
    if (event.ok) waiting.resolve(JSON.stringify(event.result ?? null));
    else waiting.reject(new Error(event.error || "The page's tool failed"));
  }

  /** The session's tools (as JSON) and whether its tab is connected; null for an unknown session. */
  tools(session: string): { site: string; tools: string; connected: boolean } | null {
    const row = this.host.sql.exec<{ site: string; tools: string }>("SELECT site, tools FROM page_sessions WHERE session = ?", session).toArray()[0];
    return row ? { site: row.site, tools: row.tools, connected: this.host.getWebSockets(session).length > 0 } : null;
  }

  /** Runs a tool in the session's tab; resolves with its result as JSON. */
  call(session: string, tool: string, argsJson: string, timeoutMs = PAGE_CALL_TIMEOUT_MS): Promise<string> {
    const socket = this.host.getWebSockets(session)[0];
    if (!socket) return Promise.reject(new Error("This page isn't connected: keep the page open while it loads its data"));
    const id = randomId(8);
    const message: PageSocketOut = { type: "call", id, tool, args: JSON.parse(argsJson) as Record<string, unknown> };
    return new Promise<string>((resolve, reject) => {
      const key = `${session}:${id}`;
      const timer = setTimeout(() => {
        this.pending.delete(key);
        reject(new Error(`The page didn't answer ${tool} within ${Math.round(timeoutMs / 1000)}s`));
      }, timeoutMs);
      this.pending.set(key, { resolve, reject, timer });
      try {
        socket.send(JSON.stringify(message));
      } catch (error) {
        clearTimeout(timer);
        this.pending.delete(key);
        reject(new Error(`Couldn't reach the page: ${(error as Error).message}`));
      }
    });
  }

  /** A tab went away: its in-flight calls fail now rather than at the timeout. */
  closed(socket: WebSocket): void {
    const session = this.host.getTags(socket)[0];
    if (!session || this.host.getWebSockets(session).some((other) => other !== socket)) return;
    for (const [key, waiting] of this.pending) {
      if (!key.startsWith(`${session}:`)) continue;
      this.pending.delete(key);
      clearTimeout(waiting.timer);
      waiting.reject(new Error("The page closed before its tool answered"));
    }
  }
}
