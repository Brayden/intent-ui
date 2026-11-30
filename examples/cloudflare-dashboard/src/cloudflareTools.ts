import { useEffect, useState } from "react";
import type { PageToolDefinition } from "@intent-ui/react";

/*
 * The site's Cloudflare tools (worker/bridge.ts): the Worker talks to Cloudflare's API MCP server
 * with the site's tokens; the page offers the tools to Intent UI like its own, and runs them by
 * calling the Worker. Empty until CLOUDFLARE_API_TOKEN is set.
 */

type Described = Omit<PageToolDefinition, "execute">;

async function callCloudflare(tool: string, args: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
  const response = await fetch("/api/cloudflare/call", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ tool, args }),
    signal,
  });
  const body = (await response.json().catch(() => ({}))) as { result?: unknown; error?: string };
  if (!response.ok) throw new Error(body.error ?? `Cloudflare call failed (${response.status})`);
  return body.result;
}

type ModelContext = { registerTool?: (tool: unknown) => void };

/** The tools, and why there are none (no token, Access, an error), for the setup notice. */
export function useCloudflareTools(): { tools: PageToolDefinition[]; problem: string | null } {
  const [tools, setTools] = useState<PageToolDefinition[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/cloudflare/tools")
      .then(async (response) => {
        const body = (await response.json().catch(() => ({}))) as { tools?: Described[]; error?: string };
        if (!response.ok || !body.tools) throw new Error(body.error ?? `HTTP ${response.status}`);
        if (cancelled) return;
        const next = body.tools.map((tool): PageToolDefinition => ({ ...tool, execute: (args, { signal }) => callCloudflare(tool.name, args, signal) }));
        setTools(next);
        // Also offered to the browser's own agents, where WebMCP is on.
        const context = (document as Document & { modelContext?: ModelContext }).modelContext;
        for (const tool of next) context?.registerTool?.(tool);
      })
      .catch((error: Error) => !cancelled && setProblem(error.message));
    return () => {
      cancelled = true;
    };
  }, []);
  return { tools, problem };
}
