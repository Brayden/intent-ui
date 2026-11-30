import type { MaterializeRequest, MaterializeResponse, ToolCallRequest, ToolCallResponse } from "../../../shared/api";
import { api } from "../../lib/api";
import { PAGE_CONNECTION, runPageToolFromClick } from "../../lib/pageTools";

/** Asks the server to generate (or reuse) UI for a deferred intent. */
export const materializeIntent = (request: MaterializeRequest) => api<MaterializeResponse>("POST", "/api/intents/materialize", request);

/**
 * Runs one tool on a connection, from a click. The page's own tools run right here in the browser
 * (ADR 0020); everything else goes through the server's gatekeeper.
 */
export const callTool = (request: ToolCallRequest): Promise<ToolCallResponse> =>
  request.connection === PAGE_CONNECTION
    ? runPageToolFromClick(request.tool, request.args ?? {}, request.confirmed ?? false)
    : api<ToolCallResponse>("POST", "/api/tools/call", request);
