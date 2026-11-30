import { isHtmlNode } from "../../../../shared/spec";
import { useBlock, useOptionalDispatch } from "../context";
import type { Scope } from "../lib/resolve";

/**
 * Fires the action of a child node that its parent renders itself (a Crumb, a MenuBarItem, a
 * FlowStep), as if that child had been clicked.
 */
export function useChildAction(childId: string, scope: Scope) {
  const { block } = useBlock();
  const dispatch = useOptionalDispatch();
  return async (item?: unknown) => {
    const child = block.nodes[childId];
    if (!child || isHtmlNode(child) || !child.action || !dispatch) return;
    await dispatch(child.action, { blockId: block.id, nodeId: childId, scope: item === undefined ? scope : { ...scope, item } });
  };
}
