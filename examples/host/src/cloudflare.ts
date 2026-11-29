import { useEffect, useState } from "react";
import type { PageToolDefinition } from "../../../packages/react/src";

/*
 * The site's Cloudflare tools (cloudflare/bridge.ts): its server talks to Cloudflare's API MCP
 * server with the site's tokens; the page offers the tools to Intent UI like its own, and runs
 * them by calling its server. Empty until CLOUDFLARE_API_TOKEN is set in .env.local.
 */

type Described = Omit<PageToolDefinition, "execute">;

async function callCloudflare(tool: string, args: Record<string, unknown>, signal: AbortSignal): Promise<unknown> {
  const response = await fetch("/acme-api/cloudflare/call", {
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

export function useCloudflareTools(): PageToolDefinition[] {
  const [tools, setTools] = useState<PageToolDefinition[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch("/acme-api/cloudflare/tools")
      .then(async (response) => {
        if (response.status === 404) return; // not configured
        const body = (await response.json()) as { tools?: Described[]; error?: string };
        if (!response.ok || !body.tools) throw new Error(body.error ?? `HTTP ${response.status}`);
        if (cancelled) return;
        const next = body.tools.map((tool): PageToolDefinition => ({ ...tool, execute: (args, { signal }) => callCloudflare(tool.name, args, signal) }));
        setTools(next);
        // Also offered to the browser's own agents, where WebMCP is on.
        const context = (document as Document & { modelContext?: ModelContext }).modelContext;
        for (const tool of next) context?.registerTool?.(tool);
      })
      .catch((error: Error) => console.warn("[acme] Cloudflare tools unavailable:", error.message));
    return () => {
      cancelled = true;
    };
  }, []);
  return tools;
}
