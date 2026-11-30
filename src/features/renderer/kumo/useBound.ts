import { useState } from "react";
import type { ComponentNode } from "../../../../shared/spec";
import { useBlock, useOptionalDispatch } from "../context";
import { resolvePath, type Scope } from "../lib/resolve";

/**
 * A control's value at `bind` (/ui/... or /route/<param>), written through `set` actions so the
 * block's UI state or the page URL changes (ADR 0013). Without a bind, the value is local state.
 * `fire` runs the node's action afterwards (e.g. a `tool` call on change).
 */
export function useBound<T>(bind: string | undefined, nodeId: string, node: ComponentNode, scope: Scope, fallback: T) {
  const { block } = useBlock();
  const dispatch = useOptionalDispatch();
  const [local, setLocal] = useState<T>(fallback);
  const origin = { blockId: block.id, nodeId, scope };
  const bound = bind ? (resolvePath(bind, scope) as T | undefined) : local;
  const value = bound === undefined || bound === null ? fallback : bound;

  const write = async (next: T, replace = true) => {
    if (!bind) setLocal(next);
    else if (dispatch) await dispatch({ name: "set", params: { path: bind, value: next, replace } }, origin);
  };
  const fire = async () => {
    if (node.action && dispatch) await dispatch(node.action, origin);
  };
  /** Write, then run the node's action. */
  const change = async (next: T, replace = true) => {
    await write(next, replace);
    await fire();
  };
  return { value, write, fire, change };
}

/** Option lists: inline [{ label, value }], strings, or bound records read by field names. */
export type Option = { label: string; value: string; description?: string };
export function toOptions(options: unknown, labelField?: string, valueField?: string): Option[] {
  if (!Array.isArray(options)) return [];
  return options.flatMap((entry): Option[] => {
    if (entry === null || entry === undefined) return [];
    if (typeof entry !== "object") return [{ label: String(entry), value: String(entry) }];
    const record = entry as Record<string, unknown>;
    const label = record[labelField ?? "label"] ?? record.name ?? record[valueField ?? "value"];
    const value = record[valueField ?? "value"] ?? record.id ?? label;
    if (label === undefined || value === undefined) return [];
    const description = typeof record.description === "string" ? record.description : undefined;
    return [{ label: String(label), value: String(value), description }];
  });
}
