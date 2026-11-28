import { describe, expect, test } from "bun:test";
import type { SourceResult, Workspace } from "../../shared/spec";
import { changedSourceIssues } from "../data/dryRun";

const ok = (data: unknown): SourceResult => ({ status: "ok", data, complete: true, fetchedAt: "t" });
const failed = (error: string): SourceResult => ({ status: "error", data: null, complete: false, fetchedAt: "t", error });
const tool = (id: string, inputs?: Record<string, string>) => ({ kind: "tool", id, connection: "web", tool: "fetch", args: {}, normalize: "$", schema: {}, ...(inputs ? { inputs } : {}) });
const workspace = { sources: { repos: tool("repos"), stars: tool("stars", { r: "repos" }), zones: tool("zones") } } as unknown as Workspace;

describe("which data failures block a change", () => {
  test("a source the change didn't touch never blocks it (e.g. GitHub rate-limits the repo list)", () => {
    expect(changedSourceIssues(workspace, { repos: failed("403 Forbidden") }, new Set())).toEqual([]);
  });

  test("a source the change adds or replaces must load", () => {
    expect(changedSourceIssues(workspace, { zones: failed("404 Not Found") }, new Set(["zones"]))).toEqual(['source "zones" failed: 404 Not Found']);
    expect(changedSourceIssues(workspace, { zones: ok([]) }, new Set(["zones"]))).toEqual([]);
  });

  test("a new source that failed only because an untouched input failed doesn't block either", () => {
    const results = { repos: failed("403 Forbidden"), stars: failed('Input "r" failed') };
    expect(changedSourceIssues(workspace, results, new Set(["stars"]))).toEqual([]);
    // …but if the change replaced the input too, both are its to fix.
    expect(changedSourceIssues(workspace, results, new Set(["repos", "stars"]))).toEqual(['source "repos" failed: 403 Forbidden']);
  });
});
