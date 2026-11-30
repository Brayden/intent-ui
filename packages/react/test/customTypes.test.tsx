import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { z } from "zod";
import { CATALOG, configureCatalog, describeCatalog, validateBlockTree, type CatalogConfig } from "../../../shared/catalog";
import { blankWorkspace, blockMeta, type Block, type BlockView } from "../../../shared/spec";
import { BlockContent, ComponentBindingsProvider, type BindingFallback, type CatalogComponent } from "../../../src/features/renderer";
import { bindComponent } from "../src/bindings";
import { defineCatalog, defineComponentType } from "../src/catalog";

const ResourceCard = defineComponentType({
  type: "ResourceCard",
  description: "One cloud resource with its status.",
  props: z.object({ name: z.string(), status: z.enum(["healthy", "down"]) }),
});
const catalog: CatalogConfig = defineCatalog({ types: [ResourceCard], only: ["Stack", "Text", "DataTable"] });

const tree = (nodes: Record<string, unknown>) => ({ root: "s", nodes: { s: { type: "Stack", props: {}, children: Object.keys(nodes) }, ...nodes } }) as Block;
const card = { c: { type: "ResourceCard", props: { name: "api", status: "healthy" } } };
const badge = { b: { type: "Badge", props: { text: "beta" } } };

function render(nodes: Record<string, unknown>, bindings: Partial<Record<string, CatalogComponent>>, fallback?: BindingFallback): string {
  const block = { ...tree(nodes), id: "b1", page: "home", slot: "main", order: 0, frame: { style: "plain", title: false, sources: false, freshness: false }, inputs: {}, view: { expr: "{}", schema: {} }, ui: {} } as Block;
  const view: BlockView = { data: {}, inputs: {} };
  return renderToString(
    <ComponentBindingsProvider bindings={bindings} fallback={fallback}>
      <BlockContent block={block} view={view} meta={blockMeta(block, view, blankWorkspace("t"))} />
    </ComponentBindingsProvider>,
  );
}

describe("an app's own catalog", () => {
  configureCatalog(catalog);
  const bindings = bindComponent(ResourceCard, ({ props }) => <b>{`${props.name} is ${props.status}`}</b>);

  test("adds types the validator and the model's catalog know", () => {
    expect(CATALOG.ResourceCard).toBe(ResourceCard);
    expect(validateBlockTree(tree(card), { generated: true })).toEqual([]);
    expect(validateBlockTree(tree({ c: { type: "ResourceCard", props: { name: "api", status: "on fire" } } })).join()).toContain("props.status");
    const described = describeCatalog();
    expect(described).toContain("### ResourceCard");
    expect(described).toContain("### DataColumn"); // a child of an allowed type
    expect(described).not.toContain("### Badge");
  });

  test("new UI may only use available types; saved documents keep theirs", () => {
    expect(validateBlockTree(tree(badge), { generated: true }).join()).toContain(`"Badge" isn't available`);
    expect(validateBlockTree(tree(badge))).toEqual([]);
  });

  test("renders your component for your type", () => {
    expect(render(card, bindings)).toContain("<b>api is healthy</b>");
  });

  test("unbound types: built-in, nothing, or your fallback", () => {
    expect(render(badge, bindings)).toContain("beta"); // Kumo's Badge
    expect(render(badge, bindings, "none")).not.toContain("beta");
    const Placeholder: CatalogComponent = ({ node }) => <i>{`no ${node.type}`}</i>;
    expect(render(badge, bindings, Placeholder)).toContain("no Badge");
    expect(render(card, {})).toContain("No component for");
  });

  test("rejects names that clash with built-in types", () => {
    expect(() => configureCatalog({ types: [{ ...ResourceCard, type: "Badge" }] })).toThrow(/built in/);
    expect(() => configureCatalog({ only: ["Nope"] })).toThrow(/unknown/);
  });
});
