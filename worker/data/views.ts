import { blocksShownOn, type Block, type BlockView, type RouteValues, type SourceResult, type Workspace } from "../../shared/spec";
import { evaluate } from "./jsonata";
import { runSources, type RunOptions } from "./sources";

/**
 * Evaluates a block's view expression with its inputs bound by alias. Failed inputs are bound
 * as null so the view still renders what it can (RFC 0002 §5.6 rule 3).
 */
export async function evaluateView(
  block: Block,
  results: Record<string, SourceResult>,
  route: RouteValues = {},
  asOf: number = Date.now(),
): Promise<BlockView> {
  const inputs: BlockView["inputs"] = {};
  const bindings: Record<string, unknown> = { route };
  for (const [alias, sourceId] of Object.entries(block.inputs)) {
    const result = results[sourceId];
    inputs[alias] = { status: result?.status ?? "error", fetchedAt: result?.fetchedAt, complete: result?.complete };
    if (result?.status !== "ok") inputs[alias].error = result?.error ?? `No source "${sourceId}"`;
    bindings[alias] = result?.status === "ok" ? result.data : null;
  }
  try {
    return { data: (await evaluate(block.view.expr, {}, bindings, { asOf })) ?? null, inputs };
  } catch (error) {
    return { data: null, inputs, error: (error as Error).message };
  }
}

/** True when any of the view's inputs failed. */
export const hasFailedInput = (view: BlockView): boolean => Object.values(view.inputs).some((input) => input.status !== "ok");

/**
 * Views to keep as the page's snapshots: a block whose inputs failed this time keeps its last
 * good snapshot, so one failed refresh doesn't replace the data the page opens with.
 */
export function snapshotsAfter(previous: Record<string, BlockView>, fresh: Record<string, BlockView>): Record<string, BlockView> {
  const next = { ...previous };
  for (const [id, view] of Object.entries(fresh)) {
    const before = previous[id];
    if (hasFailedInput(view) && before && !hasFailedInput(before)) continue;
    next[id] = view;
  }
  return next;
}

/**
 * Runs every source the page's blocks (and its app shell's) need, then computes each block's view, for these route
 * values. One clock (`asOf`) is used for the whole load, so `$now()` agrees across expressions.
 */
export async function computePage(
  workspace: Workspace,
  pageId: string,
  route: RouteValues = {},
  options: RunOptions = {},
  onlyBlocks?: string[],
): Promise<{
  views: Record<string, BlockView>;
  results: Record<string, SourceResult>;
}> {
  // The page's blocks and the app shell's around it (ADR 0024).
  const blocks = blocksShownOn(workspace, pageId).filter((block) => !onlyBlocks || onlyBlocks.includes(block.id));
  const needed = [...new Set(blocks.flatMap((block) => Object.values(block.inputs)))];
  const asOf = options.asOf ?? Date.now();
  const results = await runSources(workspace, needed, route, { ...options, asOf });
  const entries = await Promise.all(blocks.map(async (block) => [block.id, await evaluateView(block, results, route, asOf)] as const));
  return { views: Object.fromEntries(entries), results };
}
