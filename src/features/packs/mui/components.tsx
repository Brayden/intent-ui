import {
  Alert,
  AlertTitle,
  Box,
  Breadcrumbs,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  IconButton,
  InputAdornment,
  LinearProgress,
  Link,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  type ChipProps,
} from "@mui/material";
import { ArrowDownRightIcon, ArrowRightIcon, ArrowUpRightIcon, CaretDownIcon, DotsThreeIcon } from "@phosphor-icons/react";
import { useState, type ReactNode } from "react";
import {
  MenuItemPropsSchema,
  type ActionMenuProps,
  type BadgeProps,
  type BannerProps,
  type BreadcrumbsProps,
  type ButtonProps,
  type CrumbProps,
  type DataTableProps,
  type LayerCardProps,
  type LinkProps,
  type MeterProps,
  type SelectProps,
  type StatProps,
  type SurfacePropsType,
  type TabPanelProps,
  type TabsProps,
  type TextInputProps,
  type TextProps,
} from "../../../../shared/catalog";
import { isHtmlNode } from "../../../../shared/spec";
import { component, type CatalogComponent, type CatalogComponentProps } from "../../renderer/catalog/types";
import { ColumnTarget } from "../../renderer/composites/DataTable/ColumnTarget";
import { DataCell } from "../../renderer/composites/DataTable/DataCell";
import { useColumns, type Column } from "../../renderer/composites/DataTable/DataTable";
import { useRowAction } from "../../renderer/composites/DataTable/useRowAction";
import { useRowSelection } from "../../renderer/composites/DataTable/useRowSelection";
import { useTextBinding } from "../../renderer/composites/TextInput/BoundTextInput";
import { useBlock, useDispatch, useInputStatus, useOptionalDispatch } from "../../renderer/context";
import { useChildAction } from "../../renderer/kumo/childAction";
import { ICONS } from "../../renderer/kumo/icons";
import { toOptions, useBound } from "../../renderer/kumo/useBound";
import { formatValue, UNKNOWN } from "../../renderer/lib/format";
import { MuiCategoryChart, MuiTimeseriesChart } from "./charts";

/*
 * The catalog in Material UI. Each binding takes the same validated props as its Kumo counterpart
 * and reuses the same data behaviour (bindings, row actions, selection, formats); only the look
 * changes. Types without a binding here render with Kumo, recoloured by the token bridge.
 */

const text = (value: unknown) => (value === undefined || value === null ? "" : typeof value === "string" ? value : formatValue(value));
const isSafeHref = (href: unknown): href is string => typeof href === "string" && /^(https:|mailto:)/.test(href);

function MuiText({ props }: CatalogComponentProps<TextProps>) {
  const content = `${props.prefix ?? ""}${formatValue(props.text, props.format)}${props.suffix ?? ""}`;
  switch (props.variant) {
    case "heading1":
      return <Typography variant="h5" component="h1" sx={{ fontWeight: 500 }}>{content}</Typography>;
    case "heading2":
      return <Typography variant="h6" component="h2">{content}</Typography>;
    case "heading3":
      return <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 500 }}>{content}</Typography>;
    case "mono":
    case "mono-secondary":
      return (
        <Typography variant="body2" sx={{ fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace" }} color={props.variant === "mono" ? "text.primary" : "text.secondary"}>
          {content}
        </Typography>
      );
  }
  const variant = props.size === "xs" ? "caption" : props.size === "lg" ? "body1" : "body2";
  const color = { body: "text.primary", secondary: "text.secondary", success: "success.main", error: "error.main" }[props.variant];
  return (
    <Typography variant={variant} color={color} sx={props.bold ? { fontWeight: 600 } : undefined}>
      {content}
    </Typography>
  );
}

type ChipColor = NonNullable<ChipProps["color"]>;
const BADGE: Record<BadgeProps["variant"], { color: ChipColor; variant: "filled" | "outlined" }> = {
  neutral: { color: "default", variant: "filled" },
  outline: { color: "default", variant: "outlined" },
  primary: { color: "primary", variant: "filled" },
  secondary: { color: "default", variant: "outlined" },
  success: { color: "success", variant: "outlined" },
  warning: { color: "warning", variant: "outlined" },
  error: { color: "error", variant: "outlined" },
  info: { color: "info", variant: "outlined" },
  beta: { color: "secondary", variant: "outlined" },
  red: { color: "error", variant: "filled" },
  orange: { color: "warning", variant: "filled" },
  green: { color: "success", variant: "filled" },
  teal: { color: "info", variant: "filled" },
  blue: { color: "primary", variant: "filled" },
  purple: { color: "secondary", variant: "filled" },
};

function MuiBadge({ props }: CatalogComponentProps<BadgeProps>) {
  const label = formatValue(props.text);
  const look = BADGE[props.variantMap?.[label] ?? props.variant];
  if (props.appearance === "dot") {
    const dot = look.color === "default" ? "text.disabled" : `${look.color}.main`;
    return <Chip size="small" variant="outlined" label={label} icon={<Box component="span" sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: dot, ml: "8px !important" }} />} />;
  }
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  return <Chip size="small" color={look.color} variant={look.variant} label={label} icon={Icon ? <Icon size={14} /> : undefined} />;
}

const BUTTON: Record<ButtonProps["variant"], { variant: "contained" | "outlined" | "text"; color: "primary" | "error" | "inherit" }> = {
  primary: { variant: "contained", color: "primary" },
  secondary: { variant: "outlined", color: "primary" },
  outline: { variant: "outlined", color: "inherit" },
  ghost: { variant: "text", color: "primary" },
  destructive: { variant: "contained", color: "error" },
  "secondary-destructive": { variant: "outlined", color: "error" },
};
const BUTTON_SIZE = { xs: "small", sm: "small", base: "medium", lg: "large" } as const;

function MuiButton({ nodeId, node, props, scope }: CatalogComponentProps<ButtonProps>) {
  const { block } = useBlock();
  const dispatch = useOptionalDispatch();
  const { action } = node;
  const look = BUTTON[props.variant];
  const size = BUTTON_SIZE[props.size];
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const icon = Icon ? <Icon size={props.size === "lg" ? 20 : 18} /> : undefined;
  const onClick = () => action && dispatch && void dispatch(action, { blockId: block.id, nodeId, scope });

  if (props.iconOnly && icon && !props.href) {
    return (
      <Tooltip title={props.label}>
        <span>
          <IconButton size={size} color={look.color === "inherit" ? "default" : look.color} aria-label={props.label} disabled={!action} onClick={onClick}>
            {icon}
          </IconButton>
        </span>
      </Tooltip>
    );
  }
  const link = props.href && isSafeHref(props.href) ? { href: props.href, target: "_blank", rel: "noreferrer" } : undefined;
  return (
    <Button variant={look.variant} color={look.color} size={size} startIcon={icon} disableElevation disabled={!action && !link} onClick={link ? undefined : onClick} {...link}>
      {props.label}
    </Button>
  );
}

function MuiStat({ props }: CatalogComponentProps<StatProps>) {
  const status = useInputStatus(props.requires);
  const value = status.failed ? UNKNOWN : formatValue(props.value, props.format, status.complete);
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const change = typeof props.change === "number" && Number.isFinite(props.change) ? props.change : undefined;
  const good = change === undefined || change === 0 ? undefined : (change > 0) === (props.goodWhen === "up");
  const Arrow = change !== undefined && change < 0 ? ArrowDownRightIcon : ArrowUpRightIcon;
  return (
    <Card variant="outlined" sx={{ height: "100%", p: 2, display: "flex", flexDirection: "column", gap: 0.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Typography variant="body2" color="text.secondary">
          {props.label}
        </Typography>
        {Icon && (
          <Box sx={{ display: "grid", placeItems: "center", width: 32, height: 32, borderRadius: "50%", bgcolor: "action.hover", color: "primary.main" }}>
            <Icon size={16} aria-hidden />
          </Box>
        )}
      </Box>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 1, rowGap: 0.5 }}>
        <Typography variant="h5" component="span" sx={{ fontWeight: 500, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {status.loading ? <CircularProgress size={20} /> : value}
        </Typography>
        {!status.loading && change !== undefined && (
          <Chip
            size="small"
            color={good === undefined ? "default" : good ? "success" : "error"}
            variant="outlined"
            icon={change !== 0 ? <Arrow size={12} /> : undefined}
            label={formatValue(Math.abs(change), props.changeFormat)}
            sx={{ height: 20, fontVariantNumeric: "tabular-nums" }}
          />
        )}
      </Box>
      {props.hint && (
        <Typography variant="caption" color="text.secondary">
          {props.hint}
        </Typography>
      )}
    </Card>
  );
}

const SEVERITY = { default: "info", alert: "warning", error: "error", secondary: "info" } as const;

function MuiBanner({ node, props, scope, renderNode }: CatalogComponentProps<BannerProps>) {
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const actions = node.children?.length ? <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>{node.children.map((id) => renderNode(id, scope))}</Box> : undefined;
  return (
    <Alert severity={SEVERITY[props.variant]} variant={props.variant === "secondary" ? "outlined" : "standard"} icon={Icon ? <Icon size={22} /> : undefined} action={actions} sx={{ alignItems: "center" }}>
      {props.title !== undefined && <AlertTitle sx={{ mb: props.description === undefined ? 0 : undefined }}>{text(props.title)}</AlertTitle>}
      {props.description !== undefined && text(props.description)}
    </Alert>
  );
}

function MuiMeter({ props }: CatalogComponentProps<MeterProps>) {
  const value = Number(props.value ?? 0);
  const max = props.max === undefined || props.max === null ? 100 : Number(props.max);
  const safe = Number.isFinite(value) ? value : 0;
  const pct = max > props.min ? Math.min(100, Math.max(0, ((safe - props.min) / (max - props.min)) * 100)) : 0;
  const shown =
    props.valueLabel !== undefined && props.valueLabel !== null
      ? text(props.valueLabel)
      : props.format
        ? `${formatValue(safe, props.format)} / ${formatValue(max, props.format)}`
        : `${Math.round(pct)}%`;
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75, minWidth: 0 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1 }}>
        <Typography variant="body2">{props.label}</Typography>
        {props.showValue && (
          <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
            {shown}
          </Typography>
        )}
      </Box>
      <LinearProgress variant="determinate" value={pct} color={pct >= 90 ? "error" : pct >= 75 ? "warning" : "primary"} sx={{ height: 8, borderRadius: 4 }} aria-label={props.label} />
    </Box>
  );
}

function MuiSelect({ nodeId, node, props, scope }: CatalogComponentProps<SelectProps>) {
  const options = toOptions(props.options, props.labelField, props.valueField);
  const { value, change } = useBound<unknown>(props.bind, nodeId, node, scope, "");
  const current = value === undefined || value === null ? "" : String(value);
  return (
    <TextField
      select
      size="small"
      sx={{ minWidth: 192 }}
      label={props.label}
      helperText={props.description}
      value={options.some((option) => option.value === current) ? current : ""}
      onChange={(event) => void change(event.target.value, false)}
      slotProps={{
        htmlInput: { "aria-label": props.label ? undefined : (props.placeholder ?? "Choose") },
        select: { displayEmpty: !props.label, renderValue: (selected: unknown) => options.find((option) => option.value === selected)?.label ?? props.placeholder ?? "" },
      }}
    >
      {options.map((option) => (
        <MenuItem key={option.value} value={option.value}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

function MuiTextInput(component: CatalogComponentProps<TextInputProps>) {
  const { props } = component;
  const binding = useTextBinding(component);
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const start = Icon || props.prefix ? (
    <InputAdornment position="start">{Icon ? <Icon size={18} /> : props.prefix}</InputAdornment>
  ) : undefined;
  const end = props.suffix ? <InputAdornment position="end">{props.suffix}</InputAdornment> : undefined;
  return (
    <TextField
      fullWidth
      size="small"
      type={props.type}
      label={props.label}
      helperText={props.description}
      placeholder={props.placeholder}
      {...binding}
      slotProps={{ input: { startAdornment: start, endAdornment: end }, htmlInput: { "aria-label": props.label ? undefined : props.placeholder } }}
    />
  );
}

function MuiTabs({ nodeId, node, props, scope, renderNode, childNodes }: CatalogComponentProps<TabsProps>) {
  const panels = childNodes.map((child) => ({ id: child.id, props: child.props as TabPanelProps, children: child.children }));
  const { value, change } = useBound<string>(props.bind, nodeId, node, scope, panels[0]?.props.value ?? "");
  const selected = panels.find((panel) => panel.props.value === value) ?? panels[0];
  const select = (next: string | null) => next && void change(next, false);
  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
      {props.variant === "segmented" ? (
        <ToggleButtonGroup size="small" exclusive color="primary" value={selected?.props.value ?? null} onChange={(_, next: string | null) => select(next)}>
          {panels.map((panel) => (
            <ToggleButton key={panel.id} value={panel.props.value}>
              {panel.props.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      ) : (
        <Tabs value={selected?.props.value ?? false} onChange={(_, next: string) => select(next)} variant="scrollable" sx={{ borderBottom: 1, borderColor: "divider", minHeight: 40 }}>
          {panels.map((panel) => (
            <Tab key={panel.id} value={panel.props.value} label={panel.props.label} sx={{ minHeight: 40 }} />
          ))}
        </Tabs>
      )}
      {selected && <Box sx={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>{selected.children.map((id) => renderNode(id, scope))}</Box>}
    </Box>
  );
}

const PADDING = { none: 0, sm: 1.5, base: 2, lg: 3 } as const;

function MuiSurface({ node, props, scope, renderNode }: CatalogComponentProps<SurfacePropsType>) {
  return (
    <Paper
      variant={props.variant === "flat" ? "outlined" : "elevation"}
      elevation={props.variant === "flat" ? 0 : 1}
      sx={{ p: PADDING[props.padding], minWidth: 0, bgcolor: props.variant === "flat" ? "action.hover" : undefined, display: "flex", flexDirection: "column", gap: 1.5 }}
    >
      {node.children?.map((id) => renderNode(id, scope))}
    </Paper>
  );
}

function MuiLayerCard({ node, props, scope, renderNode, fireAction }: CatalogComponentProps<LayerCardProps>) {
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  return (
    <Card variant="outlined" sx={{ minWidth: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, px: 2, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
          {Icon && <Icon size={18} aria-hidden />}
          <Typography variant="subtitle2" color="text.primary">
            {text(props.title)}
          </Typography>
        </Box>
        {node.action && (
          <IconButton size="small" aria-label={`Open ${text(props.title)}`} onClick={() => void fireAction()}>
            <ArrowRightIcon size={16} />
          </IconButton>
        )}
      </Box>
      <Box sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>{node.children?.map((id) => renderNode(id, scope))}</Box>
    </Card>
  );
}

function MuiActionMenu({ node, props, scope }: CatalogComponentProps<ActionMenuProps>) {
  const { block } = useBlock();
  const dispatch = useDispatch();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const items = (node.children ?? []).flatMap((id) => {
    const child = block.nodes[id];
    if (isHtmlNode(child) || child?.type !== "MenuItem") return [];
    const parsed = MenuItemPropsSchema.safeParse(child.props);
    return parsed.success ? [{ id, props: parsed.data, action: child.action }] : [];
  });
  const open = (event: React.MouseEvent<HTMLElement>) => setAnchor(event.currentTarget);
  return (
    <>
      {props.trigger === "button" ? (
        <Button size="small" variant="outlined" endIcon={<CaretDownIcon size={14} />} onClick={open}>
          {props.label}
        </Button>
      ) : (
        <IconButton size="small" aria-label={props.label} onClick={open}>
          <DotsThreeIcon size={18} weight="bold" />
        </IconButton>
      )}
      <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }} transformOrigin={{ vertical: "top", horizontal: "right" }}>
        {items.map((item) => {
          const Icon = item.props.icon ? ICONS[item.props.icon] : undefined;
          const danger = item.props.variant === "danger";
          return (
            <MenuItem
              key={item.id}
              dense
              disabled={!item.action}
              sx={danger ? { color: "error.main" } : undefined}
              onClick={() => {
                setAnchor(null);
                if (item.action) void dispatch(item.action, { blockId: block.id, nodeId: item.id, scope });
              }}
            >
              {Icon && (
                <ListItemIcon sx={danger ? { color: "error.main" } : undefined}>
                  <Icon size={16} />
                </ListItemIcon>
              )}
              <ListItemText>{item.props.label}</ListItemText>
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}

function MuiDataTable({ nodeId, node, props, scope, renderNode }: CatalogComponentProps<DataTableProps>) {
  const columns = useColumns(node.children, scope);
  const { block } = useBlock();
  const status = useInputStatus(props.requires);
  const selection = useRowSelection(props, nodeId, scope, props.rows ?? []);
  const rowAction = useRowAction(node.action, nodeId, scope);
  const message = (title: ReactNode, description?: ReactNode) => (
    <Box sx={{ py: 4, textAlign: "center" }}>
      <Typography variant="body2">{title}</Typography>
      {description && (
        <Typography variant="caption" color="text.secondary">
          {description}
        </Typography>
      )}
    </Box>
  );

  if (!props.rows) return status.loading ? <Box sx={{ py: 4, display: "grid", placeItems: "center" }}><CircularProgress size={24} /></Box> : message("Couldn't load this data");
  if (props.rows.length === 0) return message(props.emptyTitle, props.emptyDescription);

  const align = (column: Column) => (column.props.align === "right" ? "right" : "left");
  const definitionOf = (column: Column) => (column.props.field ? block.fields?.[column.props.field]?.definition : undefined);
  return (
    <Box sx={{ overflowX: "auto", minWidth: 0 }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {selection && (
              <TableCell padding="checkbox">
                <Checkbox size="small" checked={selection.allSelected} indeterminate={selection.someSelected} onChange={(_, on) => selection.toggleAll(on)} slotProps={{ input: { "aria-label": "Select all rows" } }} />
              </TableCell>
            )}
            {columns.map((column) => (
              <ColumnTarget key={column.id} columnId={column.id} scope={scope}>
                {(onContextMenu) => (
                  <TableCell align={align(column)} onContextMenu={onContextMenu} sx={{ fontWeight: 600, color: "text.secondary", whiteSpace: "nowrap" }}>
                    <span title={definitionOf(column)}>{column.props.header}</span>
                  </TableCell>
                )}
              </ColumnTarget>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {props.rows.map((row) => {
            const rowScope = { root: scope.root, item: row };
            const clickable = rowAction?.(row);
            return (
              <TableRow key={String(row[props.rowKey])} hover selected={selection?.isSelected(row) ?? false} {...clickable} className={clickable ? "cursor-pointer" : undefined}>
                {selection && (
                  <TableCell padding="checkbox">
                    <Checkbox size="small" checked={selection.isSelected(row)} onChange={(_, on) => selection.toggleRow(row, on)} slotProps={{ input: { "aria-label": "Select row" } }} />
                  </TableCell>
                )}
                {columns.map((column) => (
                  <ColumnTarget key={column.id} columnId={column.id} scope={rowScope}>
                    {(onContextMenu) => (
                      <TableCell align={align(column)} onContextMenu={onContextMenu}>
                        <DataCell column={column.props} row={row} template={column.cellNodes.length > 0 ? column.cellNodes.map((id) => renderNode(id, rowScope)) : undefined} />
                      </TableCell>
                    )}
                  </ColumnTarget>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
}

function MuiLink({ node, props, fireAction }: CatalogComponentProps<LinkProps>) {
  const underline = props.variant === "inline" ? "always" : "hover";
  const color = props.variant === "current" ? "inherit" : "primary";
  if (isSafeHref(props.href)) {
    return (
      <Link href={props.href} target="_blank" rel="noreferrer" underline={underline} color={color}>
        {text(props.text ?? props.href)}
      </Link>
    );
  }
  return (
    <Link component="button" underline={underline} color={color} onClick={() => node.action && void fireAction()} sx={{ verticalAlign: "baseline" }}>
      {text(props.text)}
    </Link>
  );
}

function Crumb({ id, scope, crumb }: { id: string; scope: CatalogComponentProps<unknown>["scope"]; crumb: CrumbProps }) {
  const fire = useChildAction(id, scope);
  const Icon = crumb.icon ? ICONS[crumb.icon] : undefined;
  const content = (
    <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
      {Icon && <Icon size={16} />}
      {text(crumb.label)}
    </Box>
  );
  return isSafeHref(crumb.href) ? (
    <Link href={crumb.href} underline="hover" color="inherit">
      {content}
    </Link>
  ) : (
    <Link component="button" underline="hover" color="inherit" onClick={() => void fire()}>
      {content}
    </Link>
  );
}

function MuiBreadcrumbs({ props, childNodes, scope }: CatalogComponentProps<BreadcrumbsProps>) {
  return (
    <Breadcrumbs sx={{ fontSize: props.size === "sm" ? 13 : 14 }}>
      {childNodes.map((child, index) => {
        const crumb = child.props as CrumbProps;
        return index === childNodes.length - 1 ? (
          <Typography key={child.id} color="text.primary" sx={{ fontSize: "inherit" }}>
            {text(crumb.label)}
          </Typography>
        ) : (
          <Crumb key={child.id} id={child.id} scope={scope} crumb={crumb} />
        );
      })}
    </Breadcrumbs>
  );
}

export const bindings: Partial<Record<string, CatalogComponent>> = {
  Text: component(MuiText),
  Badge: component(MuiBadge),
  Button: component(MuiButton),
  Stat: component(MuiStat),
  Banner: component(MuiBanner),
  Meter: component(MuiMeter),
  Select: component(MuiSelect),
  TextInput: component(MuiTextInput),
  Tabs: component(MuiTabs),
  Surface: component(MuiSurface),
  LayerCard: component(MuiLayerCard),
  ActionMenu: component(MuiActionMenu),
  DataTable: component(MuiDataTable),
  Link: component(MuiLink),
  Breadcrumbs: component(MuiBreadcrumbs),
  TimeseriesChart: component(MuiTimeseriesChart),
  CategoryChart: component(MuiCategoryChart),
};
