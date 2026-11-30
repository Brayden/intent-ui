import { z } from "zod";
import { applyPageChanges, NewBlockSchema, PageChangesSchema } from "./pageChanges";
import { shellIssues, withShell } from "./shell";
import { SourceSchema } from "./sources";
import { FieldMetaSchema, JsonSchemaSchema, PageParamSchema, type Block, type Workspace } from "./index";

/*
 * Workspace-level changes from a chat prompt (ADR 0008): new or replaced data sources, page
 * layout changes, and blocks with their own inputs and view expressions.
 */

export const ComposeBlockSchema = NewBlockSchema.extend({
  /** alias → source id. */
  inputs: z.record(z.string(), z.string()).default({}),
  /** JSONata over the inputs (bound as $alias) producing this block's view model. */
  view: z.object({ expr: z.string().min(1), schema: JsonSchemaSchema.default({}) }),
  fields: z.record(z.string(), FieldMetaSchema).optional(),
});
export type ComposeBlock = z.infer<typeof ComposeBlockSchema>;

/** Rewires an existing block's data (new inputs/view/fields), e.g. to read `$route`. */
const BlockDataChangeSchema = z.object({
  blockId: z.string(),
  inputs: z.record(z.string(), z.string()),
  view: z.object({ expr: z.string().min(1), schema: JsonSchemaSchema.default({}) }),
  fields: z.record(z.string(), FieldMetaSchema).optional(),
});

/** Changes to one surface (a page, or the app shell): its layout and the blocks on it. */
const SurfaceChangesSchema = PageChangesSchema.omit({ newBlocks: true }).extend({
  newBlocks: z.array(ComposeBlockSchema).default([]),
  /** Rewire existing blocks' data on this surface. */
  blockData: z.array(BlockDataChangeSchema).default([]),
});
export type SurfaceChanges = z.infer<typeof SurfaceChangesSchema>;

/**
 * Structural changes to another page (not the current one or the shell): moving, patching or
 * removing what's there, e.g. taking each page's copy of the navigation off once it's in the shell.
 */
const OtherPageChangesSchema = PageChangesSchema.pick({ layoutOps: true, placements: true, blockPatches: true, removeBlocks: true }).extend({
  pageId: z.string(),
});

export const ComposeChangesSchema = SurfaceChangesSchema.extend({
  /** Sources to add, or replace by id. */
  sources: z.array(SourceSchema).default([]),
  /** Rename the page (also the workspace title for single-page workspaces). */
  pageTitle: z.string().min(1).max(120).optional(),
  /**
   * Replace the page's route params (ADR 0011/0012), e.g. to make a page show whichever artist
   * was picked. Each needs `from` (the opener's item field) and an `example` for the dry run.
   */
  pageParams: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/), PageParamSchema).optional(),
  /**
   * Changes to the app shell, the chrome around every page (navigation, header), in apps that
   * have one (ADR 0024). The rest of the changes apply to the current page.
   */
  shell: SurfaceChangesSchema.optional(),
  /**
   * Replace the app-wide params (ADR 0025): the shell's, accepted by every page and kept across
   * navigation, e.g. { "account": { "description": "Cloudflare account", "optional": true } }.
   */
  shellParams: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]*$/), PageParamSchema).optional(),
  /** Layout and block removals on other pages, for app-wide changes (e.g. moving navigation into the shell). */
  otherPages: z.array(OtherPageChangesSchema).default([]),
});
export type ComposeChanges = z.infer<typeof ComposeChangesSchema>;

/** Applies one surface's layout and block changes. */
function applySurface(workspace: Workspace, pageId: string, changes: SurfaceChanges): { workspace: Workspace; issues: string[] } {
  const page = workspace.pages[pageId];
  if (!page) return { workspace, issues: [`Unknown page "${pageId}"`] };

  const onPage = Object.values(workspace.blocks).filter((block) => block.page === pageId);
  const result = applyPageChanges(page.layout, onPage, changes);
  const issues = [...result.issues];

  const blocks = { ...workspace.blocks };
  for (const placed of result.placements) {
    const existing = blocks[placed.id];
    if (existing) blocks[placed.id] = { ...existing, slot: placed.slot, order: placed.order };
  }
  for (const patch of changes.blockPatches) {
    const existing = blocks[patch.blockId];
    if (!existing) continue;
    const title = patch.title === undefined ? existing.title : (patch.title ?? undefined);
    blocks[patch.blockId] = { ...existing, title, frame: { ...existing.frame, ...patch.frame } };
  }
  for (const id of changes.removeBlocks) delete blocks[id];
  for (const added of changes.newBlocks) {
    const elsewhere = workspace.blocks[added.id];
    if (elsewhere && elsewhere.page !== pageId) issues.push(`new block id "${added.id}" is already used on page "${elsewhere.page}"`);
    const block: Block = { ...added, page: pageId, ui: {} };
    blocks[added.id] = block;
  }
  for (const data of changes.blockData) {
    const existing = blocks[data.blockId];
    if (!existing || existing.page !== pageId) {
      issues.push(`blockData: no block "${data.blockId}" on this ${pageId === workspace.shell ? "shell" : "page"}`);
      continue;
    }
    blocks[data.blockId] = { ...existing, inputs: data.inputs, view: data.view, fields: data.fields ?? existing.fields };
  }
  const pages = { ...workspace.pages, [pageId]: { ...page, layout: result.layout } };
  return { workspace: { ...workspace, pages, blocks }, issues };
}

/** Applies compose changes to a workspace. Pure: the server validates, the client applies the same. */
export function applyComposeChanges(workspace: Workspace, pageId: string, changes: ComposeChanges): { workspace: Workspace; issues: string[] } {
  const page = workspace.pages[pageId];
  if (!page) return { workspace, issues: [`Unknown page "${pageId}"`] };
  const issues: string[] = [];
  let next: Workspace = { ...workspace, sources: { ...workspace.sources } };
  for (const source of changes.sources) next.sources[source.id] = source;

  if (changes.shell) {
    // An app without a shell gets an empty one first: just the outlet (ADR 0024).
    next = withShell(next);
    if (next.shell === undefined || next.shell === pageId) issues.push("shell: the shell can't be changed from the shell itself");
    else {
      const shell = applySurface(next, next.shell, changes.shell);
      next = shell.workspace;
      issues.push(...shell.issues.map((issue) => `shell: ${issue}`));
    }
  }
  if (changes.shellParams) {
    next = withShell(next);
    const shellId = next.shell;
    const shell = shellId ? next.pages[shellId] : undefined;
    if (shellId && shell) next = { ...next, pages: { ...next.pages, [shellId]: { ...shell, params: changes.shellParams } } };
  }
  for (const other of changes.otherPages) {
    if (other.pageId === pageId || other.pageId === next.shell || !next.pages[other.pageId]) {
      issues.push(`otherPages: "${other.pageId}" isn't another page (use the page's own changes, or "shell")`);
      continue;
    }
    const applied = applySurface(next, other.pageId, { ...other, newBlocks: [], blockData: [] });
    next = applied.workspace;
    issues.push(...applied.issues.map((issue) => `page "${other.pageId}": ${issue}`));
  }
  const surface = applySurface(next, pageId, changes);
  next = surface.workspace;
  issues.push(...surface.issues);

  for (const block of Object.values(next.blocks)) {
    for (const [alias, sourceId] of Object.entries(block.inputs)) {
      if (!next.sources[sourceId]) issues.push(`block "${block.id}" input "${alias}": unknown source "${sourceId}"`);
    }
  }
  for (const source of Object.values(next.sources)) {
    if (source.kind !== "tool") continue;
    for (const [alias, sourceId] of Object.entries(source.inputs ?? {})) {
      if (!next.sources[sourceId]) issues.push(`source "${source.id}" input "${alias}": unknown source "${sourceId}"`);
    }
  }

  const changed = next.pages[pageId] ?? page;
  const pages = { ...next.pages, [pageId]: { ...changed, title: changes.pageTitle ?? page.title, params: changes.pageParams ?? page.params } };
  const result = { ...next, pages };
  // Shell rules span pages (app-wide params vs page params), so they're checked on the result.
  issues.push(...shellIssues(result));
  return { workspace: result, issues };
}

/** Where a block's data comes from: its inputs, view expression, and field definitions. */
export const BlockDataSchema = z.object({
  inputs: z.record(z.string(), z.string()),
  view: z.object({ expr: z.string().min(1), schema: JsonSchemaSchema.default({}) }),
  fields: z.record(z.string(), FieldMetaSchema).optional(),
});
export type BlockData = z.infer<typeof BlockDataSchema>;

/**
 * Rewires one block's data (and adds/replaces sources), e.g. "make this table show today's top
 * songs" (ADR 0004 addendum). Pure: the server validates, the client applies the same.
 */
export function applyBlockData(
  workspace: Workspace,
  blockId: string,
  data: BlockData | undefined,
  sources: z.infer<typeof SourceSchema>[],
): { workspace: Workspace; issues: string[] } {
  const block = workspace.blocks[blockId];
  if (!block) return { workspace, issues: [`Unknown block "${blockId}"`] };
  const nextSources = { ...workspace.sources };
  for (const source of sources) nextSources[source.id] = source;
  const nextBlock: Block = data ? { ...block, inputs: data.inputs, view: data.view, fields: data.fields ?? block.fields } : block;
  const issues = Object.entries(nextBlock.inputs)
    .filter(([, sourceId]) => !nextSources[sourceId])
    .map(([alias, sourceId]) => `block "${blockId}" input "${alias}": unknown source "${sourceId}"`);
  return { workspace: { ...workspace, sources: nextSources, blocks: { ...workspace.blocks, [blockId]: nextBlock } }, issues };
}
