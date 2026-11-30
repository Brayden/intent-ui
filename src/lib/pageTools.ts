import { isReadOnlyPageTool, needsConfirmation, PAGE_CONNECTION, type ApiError, type PageTool } from "../../shared/api";
import { ApiRequestError } from "./api";

/*
 * The page's own tools in the browser (ADR 0020). The SDK's provider registers them here (from
 * WebMCP or its `tools` prop); the server calls the read-only ones back over the page socket, and
 * a user's click runs any of them directly through `runPageToolFromClick`.
 */

/** A tool the page runs: its description (sent to the server) plus `execute`, which stays here. */
export type BrowserTool = PageTool & {
  execute: (input: Record<string, unknown>, options: { signal: AbortSignal }) => unknown;
};

let current: BrowserTool[] = [];

/** Replaces the page's tools (the provider calls this). */
export function setPageTools(tools: BrowserTool[]): void {
  current = tools;
}

export const pageTools = (): readonly BrowserTool[] => current;

/** Unwraps MCP-style results (`structuredContent`, text content); tool-level errors throw. */
export function toolResultData(value: unknown): unknown {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return value;
  const result = value as { content?: unknown; structuredContent?: unknown; isError?: boolean };
  if (!Array.isArray(result.content) && result.structuredContent === undefined) return value;
  const text = (Array.isArray(result.content) ? result.content : [])
    .filter((part): part is { type: string; text: string } => typeof part === "object" && part !== null && part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n");
  if (result.isError) throw new Error(text || "The tool failed");
  if (result.structuredContent !== undefined) return result.structuredContent;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { text };
  }
}

/** Runs one of the page's tools here, with a time limit. */
export async function runPageTool(name: string, args: Record<string, unknown>, timeoutMs = 30_000): Promise<unknown> {
  const tool = current.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`This page has no tool "${name}"`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error(`${name} took longer than ${timeoutMs / 1000}s`)), timeoutMs);
  try {
    const run = Promise.resolve(tool.execute(args, { signal: controller.signal }));
    const aborted = new Promise<never>((_, reject) => controller.signal.addEventListener("abort", () => reject(controller.signal.reason as Error), { once: true }));
    return toolResultData(await Promise.race([run, aborted]));
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs a tool the server asked for over the page socket. Only reads: a write runs only from the
 * user's own click, so a server or model can never make the page change something.
 */
export function runPageToolForServer(name: string, args: Record<string, unknown>): Promise<unknown> {
  const tool = current.find((candidate) => candidate.name === name);
  if (!tool) return Promise.reject(new Error(`This page has no tool "${name}"`));
  if (!isReadOnlyPageTool(tool)) return Promise.reject(new Error(`${name} changes data, so it only runs when you click it in the page`));
  return runPageTool(name, args);
}

/**
 * Runs a page tool from a click (an action in generated UI). Consequential tools need the user's
 * go-ahead first: like the server's 409, so the same confirm flow asks and retries with `confirmed`.
 */
export async function runPageToolFromClick(name: string, args: Record<string, unknown>, confirmed: boolean): Promise<{ result: unknown }> {
  const tool = current.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`This page has no tool "${name}"`);
  if (needsConfirmation(tool) && !confirmed) {
    const body: ApiError = {
      error: `Confirm before running ${name}`,
      confirm: { connection: tool.annotations?.title ?? "this site", tool: name, description: tool.description },
    };
    throw new ApiRequestError(body.error, 409, body);
  }
  return { result: await runPageTool(name, args) };
}

export { PAGE_CONNECTION };
