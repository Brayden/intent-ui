import { PAGE_TOOL_DESCRIPTION_LIMIT } from "../../../shared/api/pageTools";
import { McpClient, type McpTool } from "../../../worker/mcp/client";

/*
 * Cloudflare's API MCP server (code mode: `search` the OpenAPI spec, `execute` code against the
 * API) exposed as this site's own page tools (ADR 0020). It runs on the site's server, with the
 * site's Cloudflare API tokens, which never reach the browser. Reads and writes are separate tools
 * with separate tokens, so Intent UI can use reads for page data and run writes only from a click.
 */

export const CLOUDFLARE_MCP_URL = "https://mcp.cloudflare.com/mcp";

/** The page tools this site offers, as the browser sees them (no `execute`; the page adds it). */
export type BridgeTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: { readOnlyHint?: boolean; consequentialHint?: boolean };
};

export type BridgeOptions = {
  /** A read-only API token: page data, searching the API, and reading docs. Required. */
  readToken: string;
  /** A token that can change things: only for `cloudflare_execute`, which runs from a click. */
  writeToken?: string;
  /** Told to the model, so API paths can use it (e.g. /accounts/{id}/workers/scripts). */
  accountId?: string;
  url?: string;
  fetch?: typeof fetch;
};

type Route = { upstream: string; write: boolean; schema: Record<string, unknown> };

const QUERY_GUIDE =
  "Read-only: runs your code against the Cloudflare API with a read-only token (any write is refused by Cloudflare), so it can feed page data. Find the endpoint with cloudflare_search first. Return only the fields the page needs (e.g. map results to { id, name, … }), not whole API responses.";
const EXECUTE_GUIDE =
  "Changes things in the user's Cloudflare account: runs your code with a token that can write. Only for actions the user clicks (they confirm each run); never for page data, use cloudflare_query for that.";

/**
 * Our guide, then Cloudflare's own description, cut to fit the page tool limit. A description over
 * the limit fails the schema and the browser skips the whole tool, so the guide always comes first.
 */
export function describeTool(guide: string, original: string): string {
  const room = PAGE_TOOL_DESCRIPTION_LIMIT - guide.length - 2;
  if (!original || room <= 0) return guide.slice(0, PAGE_TOOL_DESCRIPTION_LIMIT);
  const text = original.length > room ? `${original.slice(0, room - 1)}…` : original;
  return `${guide}\n\n${text}`;
}

/**
 * The call's arguments with this site's account filled in. Cloudflare's tools take an `account_id`
 * when the token can see more than one account, and fail without one; the model shouldn't have
 * to guess it, so the configured account is the default and the model can still pass another.
 */
export function withAccount(schema: Record<string, unknown>, args: Record<string, unknown>, accountId: string | undefined): Record<string, unknown> {
  const properties = schema.properties;
  const takesAccount = typeof properties === "object" && properties !== null && "account_id" in properties;
  if (!accountId || !takesAccount || args.account_id !== undefined) return args;
  return { ...args, account_id: accountId };
}

export function createCloudflareBridge(options: BridgeOptions) {
  const client = (token: string) =>
    new McpClient({ url: options.url ?? CLOUDFLARE_MCP_URL, fetch: options.fetch, headers: async () => ({ authorization: `Bearer ${token}` }), timeoutMs: 60_000 });
  const reader = client(options.readToken);
  const writer = options.writeToken ? client(options.writeToken) : null;
  const account = options.accountId ? ` The account id is ${options.accountId} (the default when account_id is left out).` : "";

  let routes: Map<string, Route> | null = null;
  let described: BridgeTool[] = [];

  /** Cloudflare's tools, mapped to this site's: search/docs as reads, execute as a read and a write. */
  async function tools(): Promise<BridgeTool[]> {
    if (routes) return described;
    const upstream: McpTool[] = await reader.listTools();
    const next = new Map<string, Route>();
    const out: BridgeTool[] = [];
    for (const tool of upstream) {
      const schema = tool.inputSchema ?? { type: "object" };
      const original = tool.description ?? "";
      if (tool.name === "execute") {
        next.set("cloudflare_query", { upstream: "execute", write: false, schema });
        out.push({ name: "cloudflare_query", description: describeTool(`${QUERY_GUIDE}${account}`, original), inputSchema: schema, annotations: { readOnlyHint: true } });
        if (writer) {
          next.set("cloudflare_execute", { upstream: "execute", write: true, schema });
          out.push({ name: "cloudflare_execute", description: describeTool(`${EXECUTE_GUIDE}${account}`, original), inputSchema: schema, annotations: { consequentialHint: true } });
        }
      } else {
        // search (the API's OpenAPI spec), docs, and anything Cloudflare adds later: reads, with the read token.
        const name = `cloudflare_${tool.name.replace(/[^A-Za-z0-9_]/g, "_")}`;
        next.set(name, { upstream: tool.name, write: false, schema });
        out.push({ name, description: describeTool(`Cloudflare API.${account}`, original), inputSchema: schema, annotations: { readOnlyHint: true } });
      }
    }
    routes = next;
    described = out;
    return out;
  }

  /** Runs one of this site's Cloudflare tools. */
  async function call(name: string, args: Record<string, unknown>): Promise<unknown> {
    if (!routes) await tools();
    const route = routes?.get(name);
    if (!route) throw new Error(`No Cloudflare tool "${name}"`);
    const target = route.write ? writer : reader;
    if (!target) throw new Error("No write token is set for Cloudflare (CLOUDFLARE_WRITE_TOKEN)");
    return target.callTool(route.upstream, withAccount(route.schema, args, options.accountId));
  }

  return { tools, call };
}
