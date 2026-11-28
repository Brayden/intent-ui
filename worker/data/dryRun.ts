import type { SourceResult, Workspace } from "../../shared/spec";

/**
 * Data failures that block a change (RFC 0002 §5.6 rule 5): only sources the change adds or
 * replaces, since those are what it's committing. A source it doesn't touch can fail for reasons
 * outside the change (a rate limit, an outage, a page that isn't open); the page shows that
 * failure where the data goes, and it never blocks a change to the UI. A source that failed
 * because one of its inputs did is reported through that input.
 */
export function changedSourceIssues(workspace: Workspace, results: Record<string, SourceResult>, changed: ReadonlySet<string>): string[] {
  const issues: string[] = [];
  for (const [id, result] of Object.entries(results)) {
    if (!changed.has(id) || result.status !== "error") continue;
    const source = workspace.sources[id];
    const inputs = source?.kind === "tool" ? Object.values(source.inputs ?? {}) : [];
    // Failed because an input did: that input is reported if the change touched it, else it's not the change's.
    const inherited = inputs.some((input) => results[input]?.status !== "ok");
    if (!inherited) issues.push(`source "${id}" failed: ${result.error}`);
  }
  return issues;
}
