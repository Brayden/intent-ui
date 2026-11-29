import type { PageToolDefinition } from "../../../packages/react/src";
import { WORKERS } from "./data";

/*
 * This app's own tools (ADR 0020): what Intent UI may read and do here, run in the browser with
 * the app's own session (a real app would call its API with fetch). Passed to the provider's
 * `tools`, and registered with WebMCP too where the browser has it, so other agents can use them.
 */

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const workerSchema = {
  type: "object",
  properties: {
    name: { type: "string" },
    status: { type: "string", enum: ["Healthy", "Degraded"] },
    requests: { type: "number", description: "Requests in the last 24 hours" },
    errors: { type: "number", description: "Errors in the last 24 hours" },
    deployedAt: { type: "string", format: "date-time" },
  },
} as const;

export const acmeTools: PageToolDefinition[] = [
//   {
//     name: "list_workers",
//     description: "The account's Workers, with status, requests and errors over the last 24 hours.",
//     inputSchema: { type: "object", properties: { status: { type: "string", enum: ["Healthy", "Degraded"], description: "Only Workers with this status" } } },
//     outputSchema: { type: "object", properties: { workers: { type: "array", items: workerSchema } } },
//     annotations: { readOnlyHint: true },
//     async execute({ status }) {
//       await wait(150); // a real app would fetch("/api/workers")
//       return { workers: WORKERS.filter((worker) => !status || worker.status === status) };
//     },
//   },
//   {
//     name: "get_worker",
//     description: "One Worker by name.",
//     inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
//     outputSchema: workerSchema,
//     annotations: { readOnlyHint: true },
//     async execute({ name }) {
//       await wait(100);
//       const worker = WORKERS.find((candidate) => candidate.name === name);
//       if (!worker) throw new Error(`No Worker named ${String(name)}`);
//       return worker;
//     },
//   },
//   {
//     name: "restart_worker",
//     description: "Restarts a Worker. Its requests fail for a few seconds.",
//     inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
//     annotations: { consequentialHint: true },
//     async execute({ name }) {
//       await wait(300);
//       return { restarted: name };
//     },
//   },
];

type ModelContext = { registerTool?: (tool: unknown, options?: { signal?: AbortSignal }) => void };

/**
 * Registers the tools with WebMCP where the browser supports it (Chrome's origin trial; locally,
 * turn on chrome://flags/#enable-webmcp-testing). Without it the provider still gets them from `tools`.
 */
export function registerWithWebMcp(): void {
  const context = (document as Document & { modelContext?: ModelContext }).modelContext;
  if (!context?.registerTool) {
    console.info("[acme] WebMCP isn't available in this browser, so the tools aren't registered with it. Intent UI still uses them through the provider's `tools`.");
    return;
  }
  for (const tool of acmeTools) {
    try {
      context.registerTool(tool);
    } catch (error) {
      console.warn(`[acme] WebMCP refused ${tool.name}:`, error);
    }
  }
  console.info(`[acme] Registered ${acmeTools.length} tools with WebMCP.`);
}
