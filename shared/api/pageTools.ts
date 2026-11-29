import { z } from "zod";

/*
 * The page's own tools (ADR 0020): tools the host page exposes in the browser (WebMCP, or the
 * provider's `tools`), which the server calls back through the browser over a WebSocket. This is
 * the contract both sides share: descriptions, socket messages, and the read/write rule.
 */

/** The connection id page tools appear under, to the model and in documents. */
export const PAGE_CONNECTION = "page";
/** The request header naming this tab's page session. */
export const PAGE_SESSION_HEADER = "x-intent-ui-page";
/** How long the server waits for the browser to run one tool. */
export const PAGE_CALL_TIMEOUT_MS = 30_000;
/** Largest result the browser sends back (the socket's message limit is 1 MiB). */
export const PAGE_RESULT_LIMIT = 900_000;

/**
 * Longest page tool description, in characters. Generous: real MCP servers (Cloudflare's code
 * mode tools) document their whole API in one description. A longer one fails the schema, and the
 * tool is skipped.
 */
export const PAGE_TOOL_DESCRIPTION_LIMIT = 16_000;

/** Names that read without changing anything, for tools without annotations (ADR 0014). */
export const READ_NAME = /^(get|list|search|read|fetch|find|query|describe|show|view|lookup|count|check)[_-]/i;

const AnnotationsSchema = z
  .object({
    title: z.string().optional(),
    readOnlyHint: z.boolean().optional(),
    destructiveHint: z.boolean().optional(),
    consequentialHint: z.boolean().optional(),
    untrustedContentHint: z.boolean().optional(),
  })
  .partial();

/** One page tool as the server sees it: no `execute`, which stays in the browser. */
export const PageToolSchema = z.object({
  name: z.string().regex(/^[A-Za-z0-9_.:-]{1,128}$/, "tool names are letters, digits and _ . : -"),
  description: z.string().max(PAGE_TOOL_DESCRIPTION_LIMIT).default(""),
  inputSchema: z.record(z.string(), z.unknown()).default({ type: "object" }),
  outputSchema: z.record(z.string(), z.unknown()).optional(),
  annotations: AnnotationsSchema.optional(),
});
export type PageTool = z.infer<typeof PageToolSchema>;
export type PageToolAnnotations = z.infer<typeof AnnotationsSchema>;

/**
 * Whether a page tool only reads: the page says so, or it says nothing and the name reads like a
 * read. Both sides use this: the server for the gatekeeper, the browser to refuse anything else
 * asked for over the socket (writes run only from the user's clicks).
 */
export function isReadOnlyPageTool(tool: { name: string; annotations?: PageToolAnnotations }): boolean {
  const hint = tool.annotations?.readOnlyHint;
  return hint ?? READ_NAME.test(tool.name);
}

/** Whether running a page tool from a click needs the user's go-ahead first. */
export function needsConfirmation(tool: { name: string; annotations?: PageToolAnnotations }): boolean {
  if (isReadOnlyPageTool(tool)) return false;
  return tool.annotations?.consequentialHint === true || tool.annotations?.destructiveHint === true;
}

/** Browser → server over the socket. */
export const PageSocketInSchema = z.union([
  /** The page's tools, sent on connect and whenever they change. `site` names the connection. */
  z.object({ type: z.literal("tools"), site: z.string().max(200), tools: z.array(PageToolSchema).max(200) }),
  z.object({ type: z.literal("result"), id: z.string(), ok: z.literal(true), result: z.unknown() }),
  z.object({ type: z.literal("result"), id: z.string(), ok: z.literal(false), error: z.string() }),
]);
export type PageSocketIn = z.infer<typeof PageSocketInSchema>;

/** Server → browser over the socket: run one read-only tool. */
export type PageSocketOut = { type: "call"; id: string; tool: string; args: Record<string, unknown> };

/** POST /api/page/session: a session for this tab (or a new ticket for an existing one). */
export const PageSessionRequestSchema = z.object({ session: z.string().max(64).optional() });
export type PageSessionResponse = { session: string; ticket: string };

/** GET /api/capabilities: what this server lets the client offer. */
export type CapabilitiesResponse = {
  /** "page": only the page's own tools (and the host's server tools); no user connections or web. */
  connections: "all" | "page";
  /** Kumo tokens mapped to the host's CSS variables, applied to Intent UI's elements (ADR 0023). */
  brandTokens: Record<string, string>;
};
