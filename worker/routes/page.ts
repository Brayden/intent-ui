import { PageSessionRequestSchema, type CapabilitiesResponse, type PageSessionResponse } from "../../shared/api";
import { stateFor, userFromState } from "../connections/oauthState";
import { connectionsStore } from "../connections/service";
import type { Env } from "../env";
import { readJson } from "../lib/http";

/*
 * Page tools (ADR 0020). A tab gets a session and a single-use ticket, then opens a WebSocket
 * with the ticket. The ticket names the user like an OAuth `state` does, since a browser can't
 * send headers with a WebSocket: the user's ConnectionsStore checks the secret part.
 */

/** POST /api/page/session — a session for this tab, or a new ticket for its existing one. */
export async function openPageSession(request: Request, env: Env): Promise<Response> {
  const { session: existing } = await readJson(request, PageSessionRequestSchema);
  const { session, secret } = await connectionsStore(env).openPageSession(existing);
  const body: PageSessionResponse = { session, ticket: stateFor(env.user, `${session}.${secret}`) };
  return Response.json(body);
}

/** The user a socket ticket was made for (the handler routes the socket to their store). */
export const userFromTicket = (ticket: string): string | null => userFromState(ticket);

/** GET /api/page/socket?ticket=… — the tab's WebSocket, held by the user's ConnectionsStore. */
export async function pageSocket(request: Request, env: Env): Promise<Response> {
  const ticket = new URL(request.url).searchParams.get("ticket") ?? "";
  const [, session = "", secret = ""] = ticket.split(".");
  const target = new URL("https://connections.internal/page");
  target.searchParams.set("session", session);
  target.searchParams.set("secret", secret);
  return connectionsStore(env).fetch(new Request(target, request));
}

/** GET /api/capabilities */
export function getCapabilities(_request: Request, env: Env): Response {
  const body: CapabilitiesResponse = { connections: env.connectionsPolicy, brandTokens: env.brandTokens };
  return Response.json(body);
}
