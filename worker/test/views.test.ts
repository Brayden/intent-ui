import { describe, expect, test } from "bun:test";
import type { Block, BlockView } from "../../shared/spec";
import { evaluateView, snapshotsAfter } from "../data/views";

const ok: BlockView = { data: { rows: [{ name: "a" }] }, inputs: { repos: { status: "ok", fetchedAt: "2026-01-01T00:00:00.000Z", complete: true } } };
const failed: BlockView = { data: { rows: [null] }, inputs: { repos: { status: "error", fetchedAt: "2026-01-02T00:00:00.000Z", complete: false, error: "rate limited" } } };

describe("block views", () => {
  test("a failed input says why", async () => {
    const block = { id: "b", page: "p", inputs: { repos: "repos" }, view: { expr: "{ 'rows': repos }" } } as unknown as Block;
    const view = await evaluateView(block, { repos: { status: "error", data: null, complete: false, fetchedAt: "x", error: "GitHub said 403" } });
    expect(view.inputs.repos).toMatchObject({ status: "error", error: "GitHub said 403" });
  });

  test("a failed refresh keeps the last good snapshot", () => {
    expect(snapshotsAfter({ b: ok }, { b: failed }).b).toBe(ok);
    expect(snapshotsAfter({ b: failed }, { b: ok }).b).toBe(ok);
    expect(snapshotsAfter({}, { b: failed }).b).toBe(failed);
  });
});
