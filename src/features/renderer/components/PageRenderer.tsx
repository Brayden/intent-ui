import { Fragment, type ReactNode } from "react";
import { blockMeta, isShell, shellPage, type Block, type BlockView, type LayoutNode, type OutletNode, type Page, type Workspace } from "../../../../shared/spec";
import { useLayoutTargetHandler } from "../targeting";
import { BlockProvider, CurrentPageProvider, useIsDraft, useRouteValues } from "../context";
import { DraftPlaceholder } from "./DraftPlaceholder";
import { blockScope } from "../lib/blockScope";
import { BlockFrame } from "./BlockFrame";
import { SlotElement } from "./HtmlElement";
import { LayoutNodeElement } from "./LayoutNodeElement";
import { NodeError } from "./NodeError";
import { NodeRenderer } from "./NodeRenderer";

type PageRendererProps = {
  workspace: Workspace;
  pageId: string;
  views: Record<string, BlockView>;
};

const EMPTY_VIEW: BlockView = { data: null, inputs: {} };

/** One block on the page: frame (title, sources, toolbar) around its body. */
function PageBlock({ block, view, workspace }: { block: Block; view: BlockView; workspace: Workspace }) {
  const meta = blockMeta(block, view, workspace);
  const scope = blockScope(block, view, meta, undefined, useRouteValues());
  return (
    <BlockProvider runtime={{ block, view }}>
      <BlockFrame
        block={block}
        meta={meta}
        toolbar={block.toolbar ? <NodeRenderer id={block.toolbar} scope={scope} /> : null}
      >
        <NodeRenderer id={block.root} scope={scope} />
      </BlockFrame>
    </BlockProvider>
  );
}

type LayoutViewProps = PageRendererProps & { page: Page; outlet?: (node: OutletNode) => ReactNode };

/** One page's freeform layout, with its blocks mounted into slots and `outlet` rendering its outlet node. */
function LayoutView({ workspace, page, views, outlet }: LayoutViewProps) {
  const draft = useIsDraft();
  const blocksIn = (slotId: string) =>
    Object.values(workspace.blocks)
      .filter((block) => block.page === page.id && block.slot === slotId)
      .sort((a, b) => a.order - b.order);

  const renderLayoutNode = (id: string): ReactNode => {
    const node = page.layout.nodes[id];
    if (!node) return draft ? <DraftPlaceholder key={id} id={id} /> : <NodeError key={id} id={id} message="Unknown layout node" />;
    if (node.kind === "outlet") return <Fragment key={id}>{outlet?.(node)}</Fragment>;
    return (
      <LayoutNodeElement key={id} pageId={page.id} id={id} node={node}>
        {node.kind === "html"
          ? node.children?.map(renderLayoutNode)
          : blocksIn(id).map((block) => <PageBlock key={block.id} block={block} view={views[block.id] ?? EMPTY_VIEW} workspace={workspace} />)}
      </LayoutNodeElement>
    );
  };
  return renderLayoutNode(page.layout.root);
}

/**
 * Renders a page: its freeform layout, with blocks mounted into slots. In an app with a shell
 * (ADR 0024), the shell's layout and blocks frame it, and the page renders at the shell's outlet.
 */
export function PageRenderer({ workspace, pageId, views }: PageRendererProps) {
  const page = workspace.pages[pageId];
  if (!page) return <NodeError id={pageId} message="Unknown page" />;
  const shell = isShell(workspace, pageId) ? undefined : shellPage(workspace);
  const content = <LayoutView workspace={workspace} pageId={pageId} views={views} page={page} />;
  return (
    <CurrentPageProvider page={{ id: page.id, intentId: page.intent?.id }}>
      {shell ? (
        <PageBackground pageId={shell.id} rootId={shell.layout.root} root={shell.layout.nodes[shell.layout.root]}>
          <LayoutView workspace={workspace} pageId={pageId} views={views} page={shell} outlet={(node) => <PageArea page={page} node={node}>{content}</PageArea>} />
        </PageBackground>
      ) : (
        <PageBackground pageId={pageId} rootId={page.layout.root} root={page.layout.nodes[page.layout.root]}>
          {content}
        </PageBackground>
      )}
    </CurrentPageProvider>
  );
}

type PageBackgroundProps = { pageId: string; rootId: string; root: LayoutNode | undefined; children: ReactNode };

/** Fills the viewport so right-clicking empty space outside the layout targets the layout root. */
function PageBackground({ pageId, rootId, root, children }: PageBackgroundProps) {
  const onContextMenu = useLayoutTargetHandler(pageId, rootId, root ?? { kind: "slot" });
  return (
    <div className="min-h-screen" onContextMenu={onContextMenu}>
      {children}
    </div>
  );
}

/** The shell's outlet, holding the page: right-clicking its empty space targets the page, not the shell. */
function PageArea({ page, node, children }: { page: Page; node: OutletNode; children: ReactNode }) {
  const onContextMenu = useLayoutTargetHandler(page.id, page.layout.root, page.layout.nodes[page.layout.root] ?? { kind: "slot" });
  return (
    <SlotElement node={node} onContextMenu={onContextMenu}>
      {children}
    </SlotElement>
  );
}
