import { describe, expect, test } from "bun:test";
import { renderToString } from "react-dom/server";
import { blankWorkspace, blockMeta, type Block, type BlockView } from "../../../shared/spec";
import { BlockContent, DataErrorsProvider } from "../../../src/features/renderer";

// The case from a real page: a source failed, so the table's rows came out as [null].
const block = {
  id: "b1", page: "home", slot: "main", order: 0,
  frame: { style: "plain", title: false, sources: false, freshness: false },
  inputs: { repos: "repos" }, view: { expr: "{}", schema: {} }, ui: {},
  root: "t", nodes: { t: { type: "DataTable", props: { rows: [null] } } },
} as unknown as Block;
const view: BlockView = { data: { rows: [null] }, inputs: { repos: { status: "error", complete: false, error: "GET https://internal.example/repos: 403" } } };

function render(showDetails?: boolean, report?: (input: string, message: string) => void): string {
  const content = <BlockContent block={block} view={view} meta={blockMeta(block, view, blankWorkspace("t"))} />;
  return renderToString(showDetails === undefined ? content : <DataErrorsProvider value={{ showDetails, report }}>{content}</DataErrorsProvider>);
}

describe("a failed input", () => {
  test("says which input failed and why, by default", () => {
    const html = render();
    expect(html).toContain("Couldn&#x27;t load &quot;repos&quot;: GET https://internal.example/repos: 403");
    expect(html).not.toContain("expected record");
  });

  test("shows only a plain message to people who can't edit", () => {
    const html = render(false);
    expect(html).toContain("Couldn&#x27;t load this data");
    expect(html).not.toContain("internal.example");
  });
});
