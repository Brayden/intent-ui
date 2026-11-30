import { ButtonGroup } from "@cloudflare/kumo/components/button-group";
import { Collapsible } from "@cloudflare/kumo/components/collapsible";
import { Flow } from "@cloudflare/kumo/components/flow";
import { Grid } from "@cloudflare/kumo/components/grid";
import { LayerCard } from "@cloudflare/kumo/components/layer-card";
import { MenuBar } from "@cloudflare/kumo/components/menubar";
import { Sidebar } from "@cloudflare/kumo/components/sidebar";
import { Surface } from "@cloudflare/kumo/components/surface";
import { TableOfContents } from "@cloudflare/kumo/components/table-of-contents";
import { Tabs } from "@cloudflare/kumo/components/tabs";
import { Text } from "@cloudflare/kumo/components/text";
import { Toolbar } from "@cloudflare/kumo/components/toolbar";
import { ControlSlotProvider } from "./toolbar";
import { Button } from "@cloudflare/kumo/components/button";
import { ArrowRightIcon } from "@phosphor-icons/react";
import type {
  ButtonGroupProps,
  CollapsibleProps,
  FlowProps,
  FlowStepProps,
  GridProps,
  LayerCardProps,
  MenuBarItemProps,
  MenuBarProps,
  SidebarItemProps,
  SidebarProps,
  SurfacePropsType,
  TableOfContentsProps,
  TabPanelProps,
  TabsProps,
} from "../../../../shared/catalog";
import type { CatalogComponentProps, ChildNode } from "../catalog/types";
import { useBlock } from "../context";
import { formatValue } from "../lib/format";
import { resolveProps, type Scope } from "../lib/resolve";
import { useChildAction } from "./childAction";
import { ICONS } from "./icons";
import { toOptions, useBound } from "./useBound";

const text = (value: unknown) => (value === undefined || value === null ? "" : typeof value === "string" ? value : formatValue(value));
const PADDING = { none: "p-0", sm: "p-3", base: "p-4", lg: "p-6" } as const;

export function KumoGrid({ node, props, scope, renderNode }: CatalogComponentProps<GridProps>) {
  return (
    <Grid variant={props.variant} gap={props.gap}>
      {node.children?.map((id) => <div key={id} className="min-w-0">{renderNode(id, scope)}</div>)}
    </Grid>
  );
}

export function KumoSurface({ node, props, scope, renderNode }: CatalogComponentProps<SurfacePropsType>) {
  const look = props.variant === "flat" ? "bg-kumo-tint" : "bg-kumo-base shadow-xs";
  return (
    <Surface className={`min-w-0 rounded-lg border border-kumo-hairline ${look} ${PADDING[props.padding]}`}>
      {node.children?.map((id) => renderNode(id, scope))}
    </Surface>
  );
}

export function KumoLayerCard({ node, props, scope, renderNode, fireAction }: CatalogComponentProps<LayerCardProps>) {
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  return (
    <LayerCard className="min-w-0">
      <LayerCard.Secondary className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          {Icon && <Icon size={16} className="text-kumo-subtle" aria-hidden />}
          {text(props.title)}
        </span>
        {node.action && (
          <Button variant="ghost" size="sm" shape="square" aria-label={`Open ${text(props.title)}`} onClick={() => void fireAction()}>
            <ArrowRightIcon size={16} />
          </Button>
        )}
      </LayerCard.Secondary>
      <LayerCard.Primary>{node.children?.map((id) => renderNode(id, scope))}</LayerCard.Primary>
    </LayerCard>
  );
}

export function KumoCollapsible({ nodeId, node, props, scope, renderNode }: CatalogComponentProps<CollapsibleProps>) {
  const { value: open, write } = useBound<boolean>(props.bind, nodeId, node, scope, props.defaultOpen);
  return (
    <Collapsible.Root open={Boolean(open)} onOpenChange={(next: boolean) => void write(next)}>
      <Collapsible.DefaultTrigger>{text(props.title)}</Collapsible.DefaultTrigger>
      <Collapsible.DefaultPanel>
        <div className="flex flex-col gap-3 pt-2">{node.children?.map((id) => renderNode(id, scope))}</div>
      </Collapsible.DefaultPanel>
    </Collapsible.Root>
  );
}

/** Panel children (TabPanel, SidebarItem) with their own children, for parents that render them. */
function panelsOf<P>(childNodes: ChildNode[]) {
  return childNodes.map((child) => ({ id: child.id, props: child.props as P, children: child.children }));
}

export function KumoTabs({ nodeId, node, props, scope, renderNode, childNodes }: CatalogComponentProps<TabsProps>) {
  const panels = panelsOf<TabPanelProps>(childNodes);
  const first = panels[0]?.props.value ?? "";
  const { value, change } = useBound<string>(props.bind, nodeId, node, scope, first);
  const selected = panels.find((panel) => panel.props.value === value) ?? panels[0];
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Tabs
        variant={props.variant}
        value={selected?.props.value}
        onValueChange={(next: string) => void change(next, false)}
        tabs={panels.map((panel) => ({ value: panel.props.value, label: panel.props.label }))}
      />
      {selected && <div className="flex min-w-0 flex-col gap-4">{selected.children.map((id) => renderNode(id, scope))}</div>}
    </div>
  );
}

export function KumoSidebar({ nodeId, node, props, scope, renderNode, childNodes }: CatalogComponentProps<SidebarProps>) {
  const items = panelsOf<SidebarItemProps>(childNodes);
  const { value, change } = useBound<string>(props.bind, nodeId, node, scope, items[0]?.props.value ?? "");
  const selected = items.find((item) => item.props.value === value) ?? items[0];
  return (
    <div className="flex min-h-80 min-w-0 overflow-hidden rounded-lg border border-kumo-hairline">
      <Sidebar.Provider contained defaultOpen collapsible="none" className="h-auto! min-h-0! w-auto!">
        <Sidebar className="border-r border-kumo-hairline">
          <Sidebar.Content>
            <Sidebar.Group>
              {props.title && <Sidebar.GroupLabel>{props.title}</Sidebar.GroupLabel>}
              <Sidebar.Menu>
                {items.map((item) => (
                  <Sidebar.MenuItem key={item.id}>
                    <Sidebar.MenuButton
                      icon={item.props.icon ? ICONS[item.props.icon] : undefined}
                      active={item === selected}
                      onClick={() => void change(item.props.value, false)}
                    >
                      {item.props.label}
                      {item.props.badge !== undefined && item.props.badge !== null && <Sidebar.MenuBadge>{text(item.props.badge)}</Sidebar.MenuBadge>}
                    </Sidebar.MenuButton>
                  </Sidebar.MenuItem>
                ))}
              </Sidebar.Menu>
            </Sidebar.Group>
          </Sidebar.Content>
        </Sidebar>
      </Sidebar.Provider>
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-5">{selected?.children.map((id) => renderNode(id, scope))}</div>
    </div>
  );
}

/** In a toolbar, text-like inputs take the free space; buttons and menus keep their size. */
const GROWS = new Set(["TextInput", "Autocomplete", "Combobox"]);

/**
 * Kumo's Toolbar: one grouped card with its controls flush and divided. Each child is one segment
 * (Kumo rounds the first and last and draws the dividers on these direct children), and the
 * children draw their toolbar variants (see toolbar.ts).
 */
export function KumoToolbar({ node, scope, renderNode }: CatalogComponentProps<Record<string, never>>) {
  const { block } = useBlock();
  return (
    <Toolbar className="flex w-full min-w-0 items-stretch">
      <ControlSlotProvider value="toolbar">
        {node.children?.map((id) => {
          const child = block.nodes[id];
          const grows = !!child && !("kind" in child) && GROWS.has(child.type);
          return (
            <div key={id} className={grows ? "flex min-w-48 flex-1 items-stretch [&>*]:flex-1" : "flex shrink-0 items-stretch"}>
              {renderNode(id, scope)}
            </div>
          );
        })}
      </ControlSlotProvider>
    </Toolbar>
  );
}

export function KumoButtonGroup({ node, props, scope, renderNode }: CatalogComponentProps<ButtonGroupProps>) {
  // Kumo overlaps joined buttons by a pixel on its direct children; while editing, each button sits
  // in a `display: contents` span (right-click targeting), so overlap the button inside it too.
  return (
    <ButtonGroup aria-label={props.label} className="[&>*:not(:first-child)>:is(button,a)]:-ms-px">
      <ControlSlotProvider value="buttonGroup">{node.children?.map((id) => renderNode(id, scope))}</ControlSlotProvider>
    </ButtonGroup>
  );
}

export function KumoMenuBar({ nodeId, node, props, scope, childNodes }: CatalogComponentProps<MenuBarProps>) {
  const items = childNodes.map((child) => ({ id: child.id, props: child.props as MenuBarItemProps }));
  const { value, change } = useBound<string>(props.bind, nodeId, node, scope, items[0]?.props.value ?? "");
  const options = items.map((item) => {
    const Icon = ICONS[item.props.icon];
    return { id: item.props.value, icon: <Icon size={16} />, tooltip: item.props.tooltip, onClick: () => void change(item.props.value) };
  });
  return (
    <div className="w-fit">
      <MenuBar optionIds isActive={value} options={options} />
    </div>
  );
}

export function KumoTableOfContents({ nodeId, node, props, scope, fireAction }: CatalogComponentProps<TableOfContentsProps>) {
  const items = toOptions(props.items);
  const { value, write } = useBound<string>(props.bind, nodeId, node, scope, items[0]?.value ?? "");
  return (
    <TableOfContents>
      <TableOfContents.Title>{props.title}</TableOfContents.Title>
      <TableOfContents.List>
        {items.map((item) => (
          <TableOfContents.Item
            key={item.value}
            active={item.value === value}
            className="cursor-pointer"
            onClick={() => void write(item.value).then(() => fireAction(item))}
          >
            {item.label}
          </TableOfContents.Item>
        ))}
      </TableOfContents.List>
    </TableOfContents>
  );
}

export function KumoFlow({ props, scope, childNodes }: CatalogComponentProps<FlowProps>) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <Flow orientation={props.orientation}>
        {childNodes.map((child) =>
          child.type === "FlowParallel" ? (
            <Flow.Parallel key={child.id}>
              {child.children.map((id) => (
                <FlowStepNode key={id} id={id} scope={scope} parallel />
              ))}
            </Flow.Parallel>
          ) : (
            <FlowStepNode key={child.id} id={child.id} scope={scope} />
          ),
        )}
      </Flow>
    </div>
  );
}

/** A FlowStep, rendered by its Flow (or FlowParallel) with its props resolved there. */
function FlowStepNode({ id, scope, parallel = false }: { id: string; scope: Scope; parallel?: boolean }) {
  const fire = useChildAction(id, scope);
  const step = useStepProps(id, scope);
  const { block } = useBlock();
  const child = block.nodes[id];
  const hasAction = !!child && !("kind" in child) && !!child.action;
  const Icon = step.icon ? ICONS[step.icon] : undefined;
  const content = (
    <>
      {Icon && <Icon size={18} className="shrink-0 text-kumo-subtle" aria-hidden />}
      <span className="flex flex-col">
        <Text size="sm" bold>
          {text(step.title)}
        </Text>
        {step.description !== undefined && step.description !== null && (
          <Text size="xs" variant="secondary">
            {text(step.description)}
          </Text>
        )}
      </span>
    </>
  );
  // Custom node content goes through `render`: an <li> in Flow's list, a <div> inside a parallel
  // group (which is already an <li>).
  const look = "flex items-center gap-2 rounded-lg bg-kumo-base px-3 py-2 text-left shadow-xs ring ring-kumo-hairline";
  const Item = parallel ? "div" : "li";
  return (
    <Flow.Node
      render={
        hasAction ? (
          <Item className="list-none">
            <button type="button" onClick={() => void fire()} className={`${look} cursor-pointer hover:ring-kumo-line`}>
              {content}
            </button>
          </Item>
        ) : (
          <Item className={look}>{content}</Item>
        )
      }
    />
  );
}

/** A FlowStep's props, resolved (it may sit in a FlowParallel, outside the Flow's childNodes). */
function useStepProps(id: string, scope: Scope): FlowStepProps {
  const { block } = useBlock();
  const node = block.nodes[id];
  if (!node || "kind" in node) return { title: "" };
  return resolveProps(node.props, scope) as FlowStepProps;
}
