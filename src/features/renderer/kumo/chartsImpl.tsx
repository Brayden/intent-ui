import { Chart, ChartPalette, GlobeMap, SankeyChart, TimeseriesChart } from "@cloudflare/kumo/components/chart";
import { Empty } from "@cloudflare/kumo/components/empty";
import { BarChart, LineChart, PieChart, SankeyChart as EchartsSankey, ScatterChart } from "echarts/charts";
import { AriaComponent, AxisPointerComponent, BrushComponent, GridComponent, LegendComponent, MarkLineComponent, ToolboxComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useState } from "react";
import type { CategoryChartProps, ChartProps, GlobeMapProps, SankeyChartProps, TimeseriesChartProps } from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../catalog/types";
import { formatValue } from "../lib/format";

echarts.use([BarChart, LineChart, PieChart, EchartsSankey, ScatterChart, AriaComponent, AxisPointerComponent, BrushComponent, GridComponent, LegendComponent, MarkLineComponent, ToolboxComponent, TooltipComponent, CanvasRenderer]);

/** Kumo follows `data-mode` on the root element, else the system setting. */
function useIsDarkMode(): boolean {
  const read = () => {
    const mode = document.documentElement.dataset.mode ?? document.body.dataset.mode;
    if (mode) return mode === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  };
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const update = () => setDark(read());
    media?.addEventListener("change", update);
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
    return () => {
      media?.removeEventListener("change", update);
      observer.disconnect();
    };
  }, []);
  return dark;
}

const SEMANTIC = { attention: "Attention", warning: "Warning", success: "Success", neutral: "Neutral" } as const;
const CATEGORICAL = ["blue", "violet", "green", "orange", "pink", "teal"] as const;

/** A catalog colour name → a Kumo palette colour; "auto" takes the next categorical colour. */
function color(name: string, index: number, dark: boolean): string {
  if (name in SEMANTIC) return ChartPalette.semantic(SEMANTIC[name as keyof typeof SEMANTIC] as never, dark);
  const slot = (CATEGORICAL as readonly string[]).indexOf(name);
  return ChartPalette.categorical(slot >= 0 ? slot : index, dark);
}

const rowsOf = (rows: unknown): Record<string, unknown>[] => (Array.isArray(rows) ? rows.filter((row): row is Record<string, unknown> => !!row && typeof row === "object") : []);
const timeOf = (value: unknown): number => (typeof value === "number" ? value : Date.parse(String(value)));

function NoData({ height }: { height: number }) {
  return (
    <div className="flex items-center justify-center" style={{ height }}>
      <Empty size="sm" title="No data to chart" />
    </div>
  );
}

export function TimeseriesChartImpl({ props }: CatalogComponentProps<TimeseriesChartProps>) {
  const dark = useIsDarkMode();
  const rows = rowsOf(props.rows);
  if (rows.length === 0) return <NoData height={props.height} />;
  const data = props.series.map((series, index) => ({
    name: series.label ?? series.field,
    color: color(series.color, index, dark),
    data: rows
      .map((row) => [timeOf(row[props.timeField]), Number(row[series.field])] as [number, number])
      .filter(([t, v]) => Number.isFinite(t) && Number.isFinite(v))
      .sort((a, b) => a[0] - b[0]),
  }));
  return (
    <TimeseriesChart
      echarts={echarts}
      isDarkMode={dark}
      type={props.type}
      data={data}
      height={props.height}
      xAxisName={props.xAxisName}
      yAxisName={props.yAxisName}
      yAxisTickFormat={(value: number) => formatValue(value, props.format)}
      tooltipValueFormat={(value: number) => formatValue(value, props.format)}
      thresholds={props.thresholds.map((t, i) => ({ value: t.value, label: t.label, color: color(t.color, i, dark) }))}
    />
  );
}

export function CategoryChartImpl({ props }: CatalogComponentProps<CategoryChartProps>) {
  const dark = useIsDarkMode();
  const rows = rowsOf(props.rows);
  if (rows.length === 0) return <NoData height={props.height} />;
  const categories = rows.map((row) => String(row[props.categoryField] ?? ""));
  const text = ChartPalette.text("primary", dark);
  const muted = ChartPalette.text("secondary", dark);
  const fmt = (value: number) => formatValue(value, props.format);
  const tooltip = { trigger: (props.type === "donut" ? "item" : "axis") as "item" | "axis", valueFormatter: (value: unknown) => fmt(Number(value)) };

  if (props.type === "donut") {
    const series = props.series[0]!;
    return (
      <Chart
        echarts={echarts}
        isDarkMode={dark}
        height={props.height}
        options={{
          tooltip,
          legend: { bottom: 0, textStyle: { color: text }, icon: "circle" },
          series: [
            {
              type: "pie",
              radius: ["55%", "80%"],
              center: ["50%", "45%"],
              avoidLabelOverlap: true,
              itemStyle: { borderColor: dark ? "#111" : "#fff", borderWidth: 2 },
              label: { show: false },
              data: rows.map((row, index) => ({ name: categories[index], value: Number(row[series.field]), itemStyle: { color: color("auto", index, dark) } })),
            },
          ],
        }}
      />
    );
  }

  const horizontal = props.type === "horizontal";
  const categoryAxis = { type: "category" as const, data: categories, axisLabel: { color: muted }, axisTick: { show: false }, axisLine: { show: false } };
  const valueAxis = { type: "value" as const, axisLabel: { color: muted, formatter: fmt }, splitLine: { lineStyle: { color: dark ? "#2a2a2a" : "#eee" } } };
  return (
    <Chart
      echarts={echarts}
      isDarkMode={dark}
      height={props.height}
      options={{
        tooltip,
        legend: props.series.length > 1 ? { top: 0, textStyle: { color: text }, icon: "circle" } : undefined,
        grid: { left: 8, right: 16, top: props.series.length > 1 ? 32 : 12, bottom: 8, containLabel: true },
        xAxis: horizontal ? valueAxis : categoryAxis,
        yAxis: horizontal ? { ...categoryAxis, inverse: true } : valueAxis,
        series: props.series.map((series, index) => ({
          type: "bar",
          name: series.label ?? series.field,
          stack: props.type === "stacked" ? "total" : undefined,
          barMaxWidth: 36,
          itemStyle: { color: color(series.color, index, dark), borderRadius: props.type === "stacked" ? 0 : horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0] },
          data: rows.map((row) => Number(row[series.field])),
        })),
      }}
    />
  );
}

export function SankeyChartImpl({ props }: CatalogComponentProps<SankeyChartProps>) {
  const dark = useIsDarkMode();
  const rows = rowsOf(props.rows);
  if (rows.length === 0) return <NoData height={props.height} />;
  const names: string[] = [];
  const index = (name: unknown) => {
    const key = String(name ?? "");
    let at = names.indexOf(key);
    if (at < 0) at = names.push(key) - 1;
    return at;
  };
  const links = rows.map((row) => ({ source: index(row[props.sourceField]), target: index(row[props.targetField]), value: Number(row[props.valueField]) || 0 }));
  const nodes = names.map((name, i) => ({ name, color: color("auto", i, dark) }));
  return <SankeyChart echarts={echarts} isDarkMode={dark} nodes={nodes} links={links} height={props.height} formatValue={(value: number) => formatValue(value, props.format)} />;
}

export function ChartImpl({ props }: CatalogComponentProps<ChartProps>) {
  const dark = useIsDarkMode();
  const palette = Array.from({ length: 6 }, (_, i) => ChartPalette.categorical(i, dark));
  return <Chart echarts={echarts} isDarkMode={dark} height={props.height} options={{ color: palette, tooltip: {}, ...props.options } as never} />;
}

export function GlobeMapImpl({ props }: CatalogComponentProps<GlobeMapProps>) {
  const dark = useIsDarkMode();
  const markers = rowsOf(props.rows).flatMap((row) => {
    const latitude = Number(row[props.latitudeField]);
    const longitude = Number(row[props.longitudeField]);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return [];
    const description = props.descriptionField ? row[props.descriptionField] : undefined;
    return [{ latitude, longitude, name: String(row[props.labelField] ?? ""), description: description === undefined ? undefined : String(description) }];
  });
  return <GlobeMap markers={markers} height={props.height} autoRotate={props.autoRotate} isDarkMode={dark} />;
}
