import { afterEach, describe, expect, it } from "bun:test";
import type { Env } from "../env";
import { TRUNCATED_ISSUE, runToolLoop } from "../llm/toolLoop";

/*
 * A final tool call cut off at the output limit (stop_reason "max_tokens"): the loop must say so,
 * not report the empty input the block started with as missing fields.
 */

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const sse = (events: object[]) =>
  new Response(events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });

/** A streamed tool call; `cut` ends it at max_tokens without closing the block. */
function toolCall(json: string, cut: boolean): object[] {
  return [
    { type: "message_start", message: { usage: { input_tokens: 10 } } },
    { type: "content_block_start", index: 0, content_block: { type: "tool_use", id: `call-${cut}`, name: "finish", input: {} } },
    { type: "content_block_delta", index: 0, delta: { type: "input_json_delta", partial_json: json } },
    ...(cut ? [] : [{ type: "content_block_stop", index: 0 }]),
    { type: "message_delta", delta: { stop_reason: cut ? "max_tokens" : "tool_use" }, usage: { output_tokens: 5 } },
  ];
}

describe("a final call cut off at the output limit", () => {
  it("asks for a smaller call, then accepts the complete one", async () => {
    const bodies: Array<{ messages: Array<{ content: unknown }> }> = [];
    const responses = [toolCall('{"title":"Worker details","blocks":[{"id":', true), toolCall('{"title":"Worker details"}', false)];
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return sse(responses.shift()!);
    }) as typeof fetch;
    const statuses: unknown[] = [];
    const env = { ANTHROPIC_API_KEY: "test", connectionsPolicy: "all", reportUsage: () => {} } as unknown as Env;
    const result = await runToolLoop(env, {
      system: "system",
      prompt: "build it",
      tools: [{ name: "finish", description: "", input_schema: { type: "object" } }],
      onToolInput: () => {},
      onStatus: (status) => statuses.push(status),
      handle: (call) => ({ ok: true, value: call.input }),
    });
    expect(result).toEqual({ value: { title: "Worker details" }, attempts: 2 });
    expect(statuses).toContainEqual({ kind: "repairing", attempt: 2, issues: [TRUNCATED_ISSUE] });
    expect(JSON.stringify(bodies[1]?.messages.at(-1))).toContain("cut off at the output limit");
  });
});
