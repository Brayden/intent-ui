import { z } from "zod";
import { CATALOG } from "./catalog";
import { allowedChildren } from "./types";
import { isAvailable, isRestricted } from "./configure";

/**
 * Describes the catalog for the model: each component's purpose, nesting rules, and props
 * as JSON Schema. Generated from the same specs the validator uses, so they can't drift.
 */
export function describeCatalog(filter: (type: string) => boolean = isAvailable): string {
  // The guides name built-in types the app may have left out of its catalog.
  const note = isRestricted() ? "Only the component types below are available in this app. Where guidance mentions another type, use the closest one listed here.\n\n" : "";
  return note + Object.values(CATALOG)
    .filter((spec) => filter(spec.type))
    .map((spec) => {
      const rules = [
        spec.parent && `only inside ${[spec.parent].flat().join(" or ")}`,
        typeof spec.children === "object" ? `children: ${allowedChildren(spec)?.join(" or ")} only` : spec.children === "any" ? "children: any" : "no children",
        spec.overlay && "can be an overlay root",
        ...Object.entries(spec.childLimits ?? {}).map(([type, max]) => `at most ${max} ${type} child${max === 1 ? "" : "ren"}`),
      ].filter(Boolean);
      const action = spec.action ? `Action: ${spec.action}` : "Action: none (never fires an action)";
      const schema = JSON.stringify(z.toJSONSchema(spec.props, { io: "input", unrepresentable: "any" }));
      return `### ${spec.type}\n${spec.description}\nRules: ${rules.join("; ")}\n${action}\nProps (JSON Schema): ${schema}`;
    })
    .join("\n\n");
}
