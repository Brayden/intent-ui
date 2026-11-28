import { describe, expect, test } from "bun:test";
import { ApiRequestError } from "../../../src/lib/api";
import { runPageToolForServer, runPageToolFromClick, setPageTools, toolResultData, type BrowserTool } from "../../../src/lib/pageTools";
import { callTool } from "../../../src/features/intents/api";

const ran: string[] = [];
const tools: BrowserTool[] = [
  { name: "list_workers", description: "", inputSchema: {}, annotations: { readOnlyHint: true }, execute: () => (ran.push("list"), { workers: 2 }) },
  { name: "rename_worker", description: "", inputSchema: {}, execute: (input) => (ran.push(`rename ${String(input.name)}`), { ok: true }) },
  { name: "delete_worker", description: "Deletes it", inputSchema: {}, annotations: { destructiveHint: true }, execute: () => (ran.push("delete"), { ok: true }) },
  { name: "slow", description: "", inputSchema: {}, annotations: { readOnlyHint: true }, execute: () => new Promise(() => {}) },
];

describe("page tools in the browser", () => {
  setPageTools(tools);

  test("the server may only run reads", async () => {
    expect(await runPageToolForServer("list_workers", {})).toEqual({ workers: 2 });
    await expect(runPageToolForServer("rename_worker", { name: "a" })).rejects.toThrow(/only runs when you click/);
    await expect(runPageToolForServer("nope", {})).rejects.toThrow(/no tool/);
    expect(ran).toEqual(["list"]);
  });

  test("a click runs writes; destructive ones ask first, like the server's 409", async () => {
    expect(await runPageToolFromClick("rename_worker", { name: "a" }, false)).toEqual({ result: { ok: true } });
    const asked = await runPageToolFromClick("delete_worker", {}, false).catch((error: unknown) => error);
    expect(asked).toBeInstanceOf(ApiRequestError);
    expect((asked as ApiRequestError).status).toBe(409);
    expect(ran).not.toContain("delete");
    expect(await runPageToolFromClick("delete_worker", {}, true)).toEqual({ result: { ok: true } });
  });

  test("actions on the page connection never go to the server", async () => {
    expect(await callTool({ connection: "page", tool: "rename_worker", args: { name: "b" } })).toEqual({ result: { ok: true } });
    expect(ran).toContain("rename b");
  });

  test("unwraps MCP-style results", () => {
    expect(toolResultData({ structuredContent: { a: 1 }, content: [] })).toEqual({ a: 1 });
    expect(toolResultData({ content: [{ type: "text", text: '{"b":2}' }] })).toEqual({ b: 2 });
    expect(toolResultData({ content: [{ type: "text", text: "hello" }] })).toEqual({ text: "hello" });
    expect(() => toolResultData({ isError: true, content: [{ type: "text", text: "Denied" }] })).toThrow("Denied");
    expect(toolResultData({ rows: [] })).toEqual({ rows: [] });
  });
});
