import { describe, expect, test } from "bun:test";
import { designBlock, designIssue, normalizeDesign } from "../llm/design";

describe("design rules", () => {
  test("the model reads a compact form: no comments, trailing spaces or extra blank lines", () => {
    expect(normalizeDesign("# Acme  \r\n<!-- note for us -->\n\n\n\n- h1 then subtitle\t\n")).toBe("# Acme\n\n- h1 then subtitle");
  });

  test("comments don't count toward the limit", () => {
    expect(designIssue(`<!-- ${"x".repeat(20_000)} -->\n# Short`)).toBeNull();
    expect(designIssue("y".repeat(12_001))).toContain("under 12,000");
  });

  test("becomes a system block that says how rules and preferences differ, or nothing", () => {
    expect(designBlock(null)).toBeNull();
    expect(designBlock("<!-- only a comment -->")).toBeNull();
    const block = designBlock("## Tables (rules)\n- sortable");
    expect(block).toContain('marked "(rules)" always apply');
    expect(block?.endsWith("## Tables (rules)\n- sortable")).toBe(true);
  });
});

describe("prompt caching with design rules", () => {
  test("the rules go first, as their own cached system block", async () => {
    const { createMessage } = await import("../llm/anthropic");
    const sent: Array<{ system: Array<{ text: string; cache_control?: unknown }> }> = [];
    const original = globalThis.fetch;
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return Response.json({ content: [], stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 } });
    }) as typeof fetch;
    try {
      const env = { ANTHROPIC_API_KEY: "sk-ant-test", reportUsage: () => {}, signal: new AbortController().signal } as never;
      await createMessage(env, { system: "guides + tools", preamble: "# Design rules", messages: [{ role: "user", content: "hi" }] });
      await createMessage(env, { system: "guides + tools", messages: [{ role: "user", content: "hi" }] });
    } finally {
      globalThis.fetch = original;
    }
    expect(sent[0]?.system.map((block) => [block.text, Boolean(block.cache_control)])).toEqual([
      ["# Design rules", true],
      ["guides + tools", true],
    ]);
    expect(sent[0]).not.toHaveProperty("preamble");
    expect(sent[1]?.system).toHaveLength(1);
  });
});
