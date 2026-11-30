import type { ActionMenuProps, MenuItemProps } from "./actionMenu";
import type { BlockSourcesProps, BlockUpdatedProps } from "./blockChrome";
import type { DataColumnProps, DataTableProps } from "./dataTable";
import type { DialogActionProps, DialogProps } from "./dialog";
import type { KeyValueListProps } from "./keyValueList";
import type { CheckboxProps, PopoverProps, StackProps, TextInputProps } from "./layout";
import type { BadgeProps, ButtonProps, TextProps } from "./primitives";
import type { RecordFormProps } from "./recordForm";
import type { StatProps } from "./stat";
import type * as D from "./kumo/display";
import type * as L from "./kumo/layout";
import type * as I from "./kumo/inputs";
import type * as C from "./kumo/charts";
import type { z } from "zod";

/**
 * Every catalog type and the props its implementation receives (after bindings are resolved and
 * defaults applied). This is the contract a host's component bindings implement.
 */
export type CatalogProps = {
  Text: TextProps;
  Badge: BadgeProps;
  Button: ButtonProps;
  Stat: StatProps;
  Stack: StackProps;
  DataTable: DataTableProps;
  DataColumn: DataColumnProps;
  KeyValueList: KeyValueListProps;
  Dialog: DialogProps;
  DialogAction: DialogActionProps;
  RecordForm: RecordFormProps;
  ActionMenu: ActionMenuProps;
  MenuItem: MenuItemProps;
  Checkbox: CheckboxProps;
  TextInput: TextInputProps;
  Popover: PopoverProps;
  BlockUpdated: BlockUpdatedProps;
  BlockSources: BlockSourcesProps;
  // Kumo layout and navigation
  Grid: L.GridProps;
  Surface: L.SurfacePropsType;
  LayerCard: L.LayerCardProps;
  Collapsible: L.CollapsibleProps;
  Tabs: L.TabsProps;
  TabPanel: L.TabPanelProps;
  Sidebar: L.SidebarProps;
  SidebarItem: L.SidebarItemProps;
  Toolbar: z.infer<typeof L.ToolbarPropsSchema>;
  ButtonGroup: L.ButtonGroupProps;
  MenuBar: L.MenuBarProps;
  MenuBarItem: L.MenuBarItemProps;
  TableOfContents: L.TableOfContentsProps;
  Flow: L.FlowProps;
  FlowStep: L.FlowStepProps;
  FlowParallel: Record<string, never>;
  // Kumo display
  Banner: D.BannerProps;
  Empty: D.EmptyProps;
  Meter: D.MeterProps;
  Code: D.CodeProps;
  ClipboardText: D.ClipboardTextProps;
  InlineCopyText: D.InlineCopyTextProps;
  Link: D.LinkProps;
  Breadcrumbs: D.BreadcrumbsProps;
  Crumb: D.CrumbProps;
  Loader: D.LoaderProps;
  SkeletonLine: D.SkeletonLineProps;
  Label: D.LabelProps;
  Tooltip: D.TooltipProps;
  CloudflareLogo: D.CloudflareLogoProps;
  Icon: D.IconProps;
  // Kumo inputs
  Select: I.SelectProps;
  Combobox: I.ComboboxProps;
  Autocomplete: I.AutocompleteProps;
  RadioGroup: I.RadioGroupProps;
  Switch: I.SwitchProps;
  Slider: I.SliderProps;
  DatePicker: I.DatePickerProps;
  DateRangePicker: I.DateRangePickerProps;
  TagInput: I.TagInputProps;
  TextArea: I.TextAreaProps;
  SensitiveInput: I.SensitiveInputProps;
  Pagination: I.PaginationProps;
  // Kumo charts
  TimeseriesChart: C.TimeseriesChartProps;
  CategoryChart: C.CategoryChartProps;
  SankeyChart: C.SankeyChartProps;
  Chart: C.ChartProps;
  GlobeMap: C.GlobeMapProps;
};

export type CatalogType = keyof CatalogProps;
