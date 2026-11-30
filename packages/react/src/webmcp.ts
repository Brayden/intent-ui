import { PageToolSchema } from "../../../shared/api";
import type { BrowserTool } from "../../../src/lib/pageTools";

/*
 * WebMCP discovery (ADR 0020). A page registers tools with `document.modelContext.registerTool`;
 * script on the same page lists them with `getTools()` and runs them with `executeTool()`, and a
 * `toolchange` event says when the list changed. It's a Chrome origin trial, so everything here
 * is optional: without it the provider's `tools` prop is the only source.
 * https://developer.chrome.com/docs/ai/webmcp/imperative-api
 */

type WebMcpTool = {
  name: string;
  description?: string;
  inputSchema?: unknown;
  outputSchema?: unknown;
  annotations?: Record<string, unknown>;
  execute?: (input: unknown, options?: { signal?: AbortSignal }) => unknown;
};

type ModelContext = EventTarget & {
  getTools?: () => WebMcpTool[] | Promise<WebMcpTool[]>;
  executeTool?: (tool: WebMcpTool | string, input: unknown, options?: { signal?: AbortSignal }) => unknown;
};

/** The page's model context, if the browser has WebMCP. */
export function modelContext(): ModelContext | null {
  if (typeof document === "undefined") return null;
  const context = (document as Document & { modelContext?: ModelContext }).modelContext;
  return context && typeof context.getTools === "function" ? context : null;
}

/** A schema the page gave as an object or JSON text. */
function schemaOf(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === "string") {
    try {
      return schemaOf(JSON.parse(value));
    } catch {
      return undefined;
    }
  }
  return value !== null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

/** The page's WebMCP tools as browser tools. Tools whose descriptions don't validate are skipped. */
export async function webMcpTools(context: ModelContext): Promise<BrowserTool[]> {
  const listed = (await context.getTools?.()) ?? [];
  return listed.flatMap((tool): BrowserTool[] => {
    const parsed = PageToolSchema.safeParse({
      name: tool.name,
      description: tool.description ?? "",
      inputSchema: schemaOf(tool.inputSchema) ?? { type: "object" },
      outputSchema: schemaOf(tool.outputSchema),
      annotations: tool.annotations,
    });
    if (!parsed.success) return [];
    const execute = (input: Record<string, unknown>, options: { signal: AbortSignal }) =>
      context.executeTool ? context.executeTool(tool, input, options) : tool.execute?.(input, options);
    return [{ ...parsed.data, execute }];
  });
}

/** Calls `onChange` with the page's WebMCP tools now and whenever they change; returns a cleanup. */
export function watchWebMcpTools(onChange: (tools: BrowserTool[]) => void, onError: (error: Error) => void): () => void {
  const context = modelContext();
  if (!context) return () => {};
  let latest = 0;
  const refresh = () => {
    const run = ++latest;
    webMcpTools(context)
      .then((tools) => run === latest && onChange(tools))
      .catch((error: Error) => onError(error));
  };
  refresh();
  context.addEventListener("toolchange", refresh);
  return () => {
    latest = -1;
    context.removeEventListener("toolchange", refresh);
  };
}
