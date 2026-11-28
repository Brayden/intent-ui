import { useEffect, useMemo, useRef, useState } from "react";
import { PageToolSchema, type PageTool } from "../../../shared/api";
import { setPageSession } from "../../../src/lib/api";
import { setPageTools, type BrowserTool } from "../../../src/lib/pageTools";
import type { ErrorReporter } from "./config";
import { PageBridge } from "./pageBridge";
import { watchWebMcpTools } from "./webmcp";

/** One of your page's tools for the provider's `tools`: a description plus `execute`. */
export type PageToolDefinition = {
  /** Letters, digits and _ . : - */
  name: string;
  /** What it does and returns, for the model. */
  description: string;
  /** JSON Schema of its input. Defaults to an object with no properties. */
  inputSchema?: Record<string, unknown>;
  /** JSON Schema of what it returns: lets the model write data sources without trying it first. */
  outputSchema?: Record<string, unknown>;
  /**
   * `readOnlyHint: true` for tools that only read: those can feed page data. Others are writes and
   * run only when the user clicks something; `consequentialHint`/`destructiveHint` ask first.
   */
  annotations?: PageTool["annotations"];
  /** Runs the tool, with your page's own session. Return JSON-able data (MCP-style results are unwrapped). */
  execute: (input: Record<string, unknown>, options: { signal: AbortSignal }) => unknown;
};

/** The descriptions the server sees (no `execute`). */
const describe = ({ execute: _execute, ...tool }: BrowserTool): PageTool => tool;

/**
 * The page's tools (ADR 0020): WebMCP's, if the browser has it and `webMCP` is on, plus `tools`
 * (which win on a name clash). Registers them for clicks and keeps the page socket in step.
 */
export function usePageTools(tools: PageToolDefinition[] | undefined, webMCP: boolean, endpoint: string, onError: ErrorReporter): BrowserTool[] {
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [discovered, setDiscovered] = useState<BrowserTool[]>([]);

  useEffect(() => {
    if (!webMCP) return setDiscovered([]);
    return watchWebMcpTools(setDiscovered, (error) => onErrorRef.current(error, { action: "read the page's WebMCP tools" }));
  }, [webMCP]);

  const all = useMemo(() => {
    const own = (tools ?? []).flatMap((tool): BrowserTool[] => {
      const parsed = PageToolSchema.safeParse(tool);
      if (!parsed.success) {
        onErrorRef.current(new Error(`Tool "${tool.name}" was skipped: ${parsed.error.issues[0]?.message ?? "invalid"}`), { action: "register the page's tools" });
        return [];
      }
      return [{ ...parsed.data, execute: tool.execute }];
    });
    const names = new Set(own.map((tool) => tool.name));
    return [...discovered.filter((tool) => !names.has(tool.name)), ...own];
  }, [tools, discovered]);

  const bridge = useRef<PageBridge | null>(null);
  useEffect(() => {
    const current = new PageBridge((error) => onErrorRef.current(error, { action: "connect the page's tools" }));
    bridge.current = current;
    setPageSession(() => current.sessionForRequest());
    return () => {
      current.dispose();
      setPageSession(null);
      bridge.current = null;
    };
  }, [endpoint]);

  useEffect(() => {
    setPageTools(all);
    bridge.current?.update(all.map(describe), window.location.host);
  }, [all, endpoint]);

  return all;
}
