import { Badge } from "@cloudflare/kumo/components/badge";
import { CodeBlock } from "@cloudflare/kumo/components/code";
import { Collapsible } from "@cloudflare/kumo/components/collapsible";
import { Link } from "@cloudflare/kumo/components/link";
import { Text } from "@cloudflare/kumo/components/text";
import { useCallback, useMemo, useState } from "react";
import { CATALOG, type CatalogSpec } from "../../../shared/catalog";
import { blankWorkspace, blockMeta, isHtmlNode, setByPointer, type Action, type Block, type BlockView } from "../../../shared/spec";
import { navigate } from "../../app/router";
import { useToasts } from "../../lib/useToasts";
import { BlockContent, DispatchProvider, resolveParams, type ActionOrigin } from "../renderer";

/*
 * The catalog gallery (/catalog): every component the model can use, rendered from its catalog
 * example with working UI state. Built from the catalog itself, so it can't fall out of date.
 */

export const CATALOG_GROUPS: Array<{ title: string; description: string; types: string[] }> = [
  { title: "Layout", description: "Arrange content inside a block.", types: ["Stack", "Grid", "Surface", "LayerCard", "Collapsible", "Tabs", "Sidebar", "Toolbar", "ButtonGroup", "MenuBar", "TableOfContents", "Flow"] },
  { title: "Data", description: "Show values from the block's view model.", types: ["Stat", "DataTable", "KeyValueList", "Text", "Badge", "Meter", "Code", "ClipboardText", "InlineCopyText", "Icon", "Label", "Tooltip", "Link", "Breadcrumbs", "CloudflareLogo"] },
  { title: "Charts", description: "Plot rows from the view model, in Kumo's chart palette.", types: ["TimeseriesChart", "CategoryChart", "SankeyChart", "GlobeMap", "Chart"] },
  { title: "Feedback", description: "States, messages and placeholders.", types: ["Banner", "Empty", "Loader", "SkeletonLine"] },
  { title: "Actions and overlays", description: "Run actions, open menus and dialogs.", types: ["Button", "ActionMenu", "Popover", "Dialog", "RecordForm"] },
  { title: "Inputs", description: "Bound two-way to UI state or the page URL.", types: ["TextInput", "TextArea", "SensitiveInput", "Select", "Combobox", "Autocomplete", "RadioGroup", "Checkbox", "Switch", "Slider", "DatePicker", "DateRangePicker", "TagInput", "Pagination"] },
];

const gallery = blankWorkspace("Catalog");

/** One catalog example as a live block: its own UI state; `set` writes it, other actions toast. */
export function CatalogExample({ spec }: { spec: CatalogSpec }) {
  const example = spec.example!;
  const toasts = useToasts();
  const [ui, setUi] = useState<Record<string, unknown>>(example.ui ?? {});
  const block: Block = useMemo(
    () => ({
      id: spec.type,
      page: "home",
      slot: "main",
      order: 0,
      frame: { style: "plain", title: false, sources: false, freshness: false },
      inputs: {},
      view: { expr: "{}", schema: {} },
      ui,
      root: example.root,
      nodes: example.nodes as Block["nodes"],
    }),
    [spec.type, example, ui],
  );
  const view: BlockView = useMemo(() => ({ data: example.data ?? {}, inputs: {} }), [example]);
  const meta = blockMeta(block, view, gallery);

  const dispatch = useCallback(
    async (action: Action, origin: ActionOrigin) => {
      const params = resolveParams(action.params, origin.scope);
      if (action.name === "set" && typeof params.path === "string" && params.path.startsWith("/ui/")) {
        const path = params.path.slice("/ui".length);
        setUi((current) => setByPointer(current, path, params.value));
        return;
      }
      if (action.name === "close") return setUi(example.ui ?? {});
      const node = block.nodes[origin.nodeId];
      const label = node && !isHtmlNode(node) ? node.type : origin.nodeId;
      toasts.add({ title: `${label} fired “${action.name}”`, description: "In a real page this runs the action.", variant: "info" });
    },
    [block, example, toasts],
  );

  return (
    <DispatchProvider dispatch={dispatch}>
      <BlockContent block={block} view={view} meta={meta} />
    </DispatchProvider>
  );
}

export function CatalogEntry({ spec }: { spec: CatalogSpec }) {
  const [open, setOpen] = useState(false);
  const children = Object.values(spec.example?.nodes ?? {})
    .map((node) => (node as { type?: string }).type)
    .filter((type): type is string => !!type && type !== spec.type && !!CATALOG[type]?.parent);
  return (
    <section id={spec.type} className="flex min-w-0 scroll-mt-6 flex-col gap-4 rounded-xl border border-kumo-hairline bg-kumo-base p-5">
      <div className="flex flex-wrap items-baseline gap-2">
        <Text variant="heading3" as="h3">
          {spec.type}
        </Text>
        {[...new Set(children)].map((type) => (
          <Badge key={type} variant="secondary">
            {type}
          </Badge>
        ))}
        {spec.action && <Badge variant="outline">fires actions</Badge>}
      </div>
      <Text variant="secondary" size="sm">
        {spec.description}
      </Text>
      <div className="min-w-0 rounded-lg border border-dashed border-kumo-line bg-kumo-canvas p-4">
        <CatalogExample spec={spec} />
      </div>
      <Collapsible.Root open={open} onOpenChange={setOpen}>
        <Collapsible.DefaultTrigger>Spec</Collapsible.DefaultTrigger>
        <Collapsible.DefaultPanel>
          <CodeBlock lang="jsonc" code={JSON.stringify({ root: spec.example!.root, nodes: spec.example!.nodes, ...(spec.example!.data ? { data: spec.example!.data } : {}) }, null, 2)} />
        </Collapsible.DefaultPanel>
      </Collapsible.Root>
    </section>
  );
}

export function CatalogGallery() {
  const total = Object.values(CATALOG).length;
  return (
    <div className="mx-auto flex max-w-6xl gap-10 px-6 py-10">
      <nav className="sticky top-6 hidden h-fit w-48 shrink-0 flex-col gap-4 lg:flex" aria-label="Catalog sections">
        {CATALOG_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-1">
            <Text size="xs" variant="secondary" bold>
              {group.title.toUpperCase()}
            </Text>
            {group.types.map((type) => (
              <a key={type} href={`#${type}`} className="text-sm text-kumo-default hover:text-kumo-brand">
                {type}
              </a>
            ))}
          </div>
        ))}
      </nav>
      <div className="flex min-w-0 flex-1 flex-col gap-10">
        <header className="flex flex-col gap-2">
          <Link href="/" onClick={(event) => (event.preventDefault(), navigate("/"))}>
            ← Workspaces
          </Link>
          <Text variant="heading1" as="h1">
            Component catalog
          </Text>
          <Text variant="secondary">
            The {total} component types generated pages are built from: Cloudflare's Kumo design system with data-friendly props. Every example below is a live block
            rendered from the same catalog the model, validator and renderer use.
          </Text>
        </header>
        {CATALOG_GROUPS.map((group) => (
          <div key={group.title} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <Text variant="heading2" as="h2">
                {group.title}
              </Text>
              <Text variant="secondary">{group.description}</Text>
            </div>
            <div className="flex flex-col gap-4">
              {group.types.map((type) => CATALOG[type]?.example && <CatalogEntry key={type} spec={CATALOG[type]!} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
