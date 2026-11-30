import type { z } from "zod";

/**
 * What the model and the validator know about a component: its props and how it nests.
 * The React implementation lives in `src/features/renderer`, keyed by `type`.
 */
export type CatalogSpec = {
  type: string;
  /** One or two sentences, shown to the model in the catalog prompt. */
  description: string;
  props: z.ZodType;
  /** Set when the node only makes sense inside this parent type, or one of these (e.g. DataColumn → DataTable). */
  parent?: string | string[];
  /** Which children the node accepts: any, none (the default), or only this type (or these types). */
  children?: "none" | "any" | { only: string | string[] };
  /** At most this many children of a type, e.g. `{ DialogAction: 1 }`. */
  childLimits?: Record<string, number>;
  /**
   * When the component fires the node's `action`, and what `$item` is then. Components without
   * it never fire actions, and the validator rejects an `action` on them (it would be ignored).
   */
  action?: string;
  /** True for components that can be the root of an overlay template (e.g. Dialog). */
  overlay?: boolean;
  /**
   * A small, valid block tree showing the type in use, with view-model `data` for its bindings.
   * Rendered by the catalog gallery and checked by tests, so every type has a working example.
   * Types only used inside a parent (e.g. TabPanel) appear in the parent's example.
   */
  example?: CatalogExample;
};

export type CatalogExample = {
  root: string;
  nodes: Record<string, unknown>;
  /** The block's view model, for `{ "path": … }` bindings. */
  data?: unknown;
  /** Initial UI state (/ui/...). */
  ui?: Record<string, unknown>;
};

/** The child types a spec allows, when it restricts them. */
export const allowedChildren = (spec: Pick<CatalogSpec, "children">): string[] | null =>
  typeof spec.children === "object" ? (Array.isArray(spec.children.only) ? spec.children.only : [spec.children.only]) : null;
