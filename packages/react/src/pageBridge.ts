import type { PageSessionResponse, PageSocketOut, PageTool } from "../../../shared/api";
import { PAGE_RESULT_LIMIT } from "../../../shared/api";
import { api, apiUrl } from "../../../src/lib/api";
import { runPageToolForServer } from "../../../src/lib/pageTools";

/*
 * The page socket (ADR 0020): while the page has tools, this tab keeps a WebSocket to the server,
 * tells it the tools' descriptions, and runs the read-only calls the server sends back. Requests
 * wait briefly for it so a page that just loaded can already use its tools.
 */

/** How long a request waits for the socket before going without the page's tools. */
const READY_WAIT_MS = 4000;
const RETRY_MS = [1000, 2000, 5000, 10_000, 30_000];

/** The socket's address for a ticket: the API's own URL with ws(s). */
function socketUrl(ticket: string): string {
  const url = new URL(apiUrl(`/api/page/socket?ticket=${encodeURIComponent(ticket)}`), window.location.href);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  return url.toString();
}

/** A tool's result as one socket message, or an error when it's too large to send. */
function resultMessage(id: string, result: unknown): string {
  const message = JSON.stringify({ type: "result", id, ok: true, result: result ?? null });
  if (message.length <= PAGE_RESULT_LIMIT) return message;
  return JSON.stringify({ type: "result", id, ok: false, error: `The result is too large (${Math.round(message.length / 1000)} kB); ask for less (fewer rows or fields)` });
}

export class PageBridge {
  private tools: PageTool[] = [];
  private site = "";
  private socket: WebSocket | null = null;
  private session: string | null = null;
  private ready: Promise<string | null> | null = null;
  private resolveReady: ((session: string | null) => void) | null = null;
  private retries = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private closed = false;
  /** A session request is in flight (tools can change several times while the page loads). */
  private connecting = false;

  constructor(private readonly onError: (error: Error) => void = () => {}) {}

  /** The page's tools changed (descriptions only; `execute` stays in src/lib/pageTools). */
  update(tools: PageTool[], site: string): void {
    this.tools = tools;
    this.site = site;
    if (tools.length === 0) return this.disconnect();
    if (this.socket?.readyState === WebSocket.OPEN) this.sendTools(this.socket);
    else if (!this.socket) void this.connect(); // a connecting socket sends the latest tools when it opens
  }

  /** This tab's session for a request: once the socket is up, or null if it isn't soon. */
  sessionForRequest(): Promise<string | null> {
    if (this.tools.length === 0 || this.closed) return Promise.resolve(null);
    if (this.socket?.readyState === WebSocket.OPEN && this.session) return Promise.resolve(this.session);
    if (!this.ready) return Promise.resolve(null);
    return Promise.race([this.ready, new Promise<null>((resolve) => setTimeout(() => resolve(null), READY_WAIT_MS))]);
  }

  dispose(): void {
    this.closed = true;
    this.disconnect();
  }

  private disconnect(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    const socket = this.socket;
    this.socket = null;
    socket?.close(1000, "No page tools");
    this.settle(null);
  }

  private settle(session: string | null): void {
    this.resolveReady?.(session);
    this.resolveReady = null;
    if (session === null) this.ready = null;
  }

  private async connect(): Promise<void> {
    if (this.closed || this.socket || this.connecting || this.tools.length === 0) return;
    this.ready ??= new Promise((resolve) => (this.resolveReady = resolve));
    let opened: PageSessionResponse;
    this.connecting = true;
    try {
      opened = await api<PageSessionResponse>("POST", "/api/page/session", this.session ? { session: this.session } : {});
    } catch (error) {
      this.onError(error as Error);
      return this.retry();
    } finally {
      this.connecting = false;
    }
    if (this.closed || this.tools.length === 0) return this.settle(null);
    const socket = new WebSocket(socketUrl(opened.ticket));
    this.socket = socket;
    socket.addEventListener("open", () => {
      this.session = opened.session;
      this.retries = 0;
      this.sendTools(socket);
      this.settle(opened.session);
      this.ready = Promise.resolve(opened.session);
    });
    socket.addEventListener("message", (event) => void this.handle(socket, event.data));
    socket.addEventListener("close", () => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.ready = null;
      this.retry();
    });
  }

  private retry(): void {
    if (this.closed || this.tools.length === 0 || this.retryTimer) return;
    const delay = RETRY_MS[Math.min(this.retries++, RETRY_MS.length - 1)] ?? 30_000;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, delay);
  }

  private sendTools(socket: WebSocket): void {
    socket.send(JSON.stringify({ type: "tools", site: this.site, tools: this.tools }));
  }

  private async handle(socket: WebSocket, data: unknown): Promise<void> {
    if (typeof data !== "string") return;
    let message: PageSocketOut;
    try {
      message = JSON.parse(data) as PageSocketOut;
    } catch {
      return;
    }
    if (message.type !== "call") return;
    try {
      const result = await runPageToolForServer(message.tool, message.args ?? {});
      socket.send(resultMessage(message.id, result));
    } catch (error) {
      socket.send(JSON.stringify({ type: "result", id: message.id, ok: false, error: (error as Error).message || "The tool failed" }));
    }
  }
}
