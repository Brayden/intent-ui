import { z } from "zod";
import { isReadOnlyPageTool, needsConfirmation, PAGE_CONNECTION, PageToolSchema, type ToolInfo } from "../../shared/api";
import type { Env } from "../env";
import { HttpError } from "../lib/http";
import { connectionsStore } from "./service";
import type { Connection } from "./types";

/**
 * The page's own tools for this request (ADR 0020): the tab named by the request's page session
 * described them over its socket, and each call is run there. Only reads run this way; a write
 * runs only from the user's click in the page, so asking for one here is refused (and the
 * browser refuses it too).
 */
export async function pageConnection(env: Env): Promise<Connection | null> {
  const session = env.pageSession;
  if (!session) return null;
  const store = connectionsStore(env);
  const found = await store.pageTools(session);
  if (!found) return null;
  const parsed = z.array(PageToolSchema).safeParse(JSON.parse(found.tools));
  if (!parsed.success || parsed.data.length === 0) return null;
  const tools: ToolInfo[] = parsed.data.map((tool) => ({
    connection: PAGE_CONNECTION,
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    ...(tool.outputSchema ? { outputSchema: tool.outputSchema } : {}),
    readOnly: isReadOnlyPageTool(tool),
    destructive: needsConfirmation(tool),
  }));
  return {
    id: PAGE_CONNECTION,
    name: found.site || "This site",
    tools,
    async call(name, args) {
      const tool = tools.find((candidate) => candidate.name === name);
      if (!tool) throw new HttpError(404, `The page has no tool "${name}"`);
      if (!tool.readOnly) throw new HttpError(403, `${name} changes data, so it only runs when the user clicks it in the page`);
      return JSON.parse(await store.callPageTool(session, name, JSON.stringify(args))) as unknown;
    },
  };
}
