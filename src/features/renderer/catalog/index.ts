import { CATALOG, type CatalogSpec } from "../../../../shared/catalog";
import { ActionMenu } from "../composites/ActionMenu/ActionMenu";
import { BlockSources, BlockUpdated } from "../composites/BlockChrome/BlockChrome";
import { BoundCheckbox } from "../composites/Checkbox/BoundCheckbox";
import { BoundTextInput } from "../composites/TextInput/BoundTextInput";
import { PopoverComposite } from "../composites/Popover/PopoverComposite";
import { Stack } from "../composites/Stack/Stack";
import { DataTable } from "../composites/DataTable/DataTable";
import { DialogComposite } from "../composites/Dialog/DialogComposite";
import { KeyValueList } from "../composites/KeyValueList/KeyValueList";
import { RecordForm } from "../composites/RecordForm/RecordForm";
import { Stat } from "../composites/Stat/Stat";
import { KumoBadge } from "../kumo/KumoBadge";
import { KumoButton } from "../kumo/KumoButton";
import { KumoText } from "../kumo/KumoText";
import * as Charts from "../kumo/charts";
import * as Display from "../kumo/display";
import * as Inputs from "../kumo/inputs";
import * as Layout from "../kumo/layout";
import { component, type CatalogComponent } from "./types";

/** Renders nothing: these nodes are rendered by their parent (see each spec's `parent`). */
const RenderedByParent: CatalogComponent = () => null;

const COMPONENTS: Record<string, CatalogComponent> = {
  Text: component(KumoText),
  Badge: component(KumoBadge),
  Button: component(KumoButton),
  DataTable: component(DataTable),
  DataColumn: RenderedByParent,
  Stat: component(Stat),
  ActionMenu: component(ActionMenu),
  MenuItem: RenderedByParent,
  Dialog: component(DialogComposite),
  RecordForm: component(RecordForm),
  KeyValueList: component(KeyValueList),
  Stack: component(Stack),
  Checkbox: component(BoundCheckbox),
  TextInput: component(BoundTextInput),
  Popover: component(PopoverComposite),
  BlockUpdated: component(BlockUpdated),
  BlockSources: component(BlockSources),
  // Kumo layout and navigation
  Grid: component(Layout.KumoGrid),
  Surface: component(Layout.KumoSurface),
  LayerCard: component(Layout.KumoLayerCard),
  Collapsible: component(Layout.KumoCollapsible),
  Tabs: component(Layout.KumoTabs),
  TabPanel: RenderedByParent,
  Sidebar: component(Layout.KumoSidebar),
  SidebarItem: RenderedByParent,
  Toolbar: component(Layout.KumoToolbar),
  ButtonGroup: component(Layout.KumoButtonGroup),
  MenuBar: component(Layout.KumoMenuBar),
  MenuBarItem: RenderedByParent,
  TableOfContents: component(Layout.KumoTableOfContents),
  Flow: component(Layout.KumoFlow),
  FlowStep: RenderedByParent,
  FlowParallel: RenderedByParent,
  // Kumo display
  Banner: component(Display.KumoBanner),
  Empty: component(Display.KumoEmpty),
  Meter: component(Display.KumoMeter),
  Code: component(Display.KumoCode),
  ClipboardText: component(Display.KumoClipboardText),
  InlineCopyText: component(Display.KumoInlineCopyText),
  Link: component(Display.KumoLink),
  Breadcrumbs: component(Display.KumoBreadcrumbs),
  Crumb: RenderedByParent,
  Loader: component(Display.KumoLoader),
  SkeletonLine: component(Display.KumoSkeletonLine),
  Label: component(Display.KumoLabel),
  Tooltip: component(Display.KumoTooltip),
  CloudflareLogo: component(Display.KumoCloudflareLogo),
  Icon: component(Display.KumoIcon),
  // Kumo inputs
  Select: component(Inputs.KumoSelect),
  Combobox: component(Inputs.KumoCombobox),
  Autocomplete: component(Inputs.KumoAutocomplete),
  RadioGroup: component(Inputs.KumoRadioGroup),
  Switch: component(Inputs.KumoSwitch),
  Slider: component(Inputs.KumoSlider),
  DatePicker: component(Inputs.KumoDatePicker),
  DateRangePicker: component(Inputs.KumoDateRangePicker),
  TagInput: component(Inputs.KumoTagInput),
  TextArea: component(Inputs.KumoTextArea),
  SensitiveInput: component(Inputs.KumoSensitiveInput),
  Pagination: component(Inputs.KumoPagination),
  // Kumo charts (load ECharts on first use)
  TimeseriesChart: component(Charts.KumoTimeseriesChart),
  CategoryChart: component(Charts.KumoCategoryChart),
  SankeyChart: component(Charts.KumoSankeyChart),
  Chart: component(Charts.KumoChart),
  GlobeMap: component(Charts.KumoGlobeMap),
};

export type CatalogEntry = { spec: CatalogSpec; component: CatalogComponent | undefined };

/**
 * A type's catalog spec joined with its built-in implementation (none for an app's own types,
 * which only render through bindings). Looked up live, so types an app adds at startup count.
 */
export function catalogEntry(type: string): CatalogEntry | undefined {
  const spec = CATALOG[type];
  return spec ? { spec, component: COMPONENTS[type] } : undefined;
}

export type { CatalogComponent, CatalogComponentProps } from "./types";
