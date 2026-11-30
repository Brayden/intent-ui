import { Box, Typography, useTheme } from "@mui/material";
import { blue, deepPurple, green, orange, pink, teal } from "@mui/material/colors";
import { BarChart } from "@mui/x-charts/BarChart";
import { ChartsReferenceLine } from "@mui/x-charts/ChartsReferenceLine";
import { LineChart } from "@mui/x-charts/LineChart";
import { PieChart } from "@mui/x-charts/PieChart";
import type { CategoryChartProps, TimeseriesChartProps } from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../../renderer/catalog/types";
import { withLoading } from "../../renderer/kumo/charts";
import { formatValue } from "../../renderer/lib/format";

/** Chart catalog types drawn with MUI X Charts (SVG), in the Material palette. */

const CATEGORICAL = { blue: blue[600], violet: deepPurple[400], green: green[600], orange: orange[700], pink: pink[500], teal: teal[500] } as const;
// "auto" colours, in the same order as the Kumo palette reads (blue, orange, pink, …).
const ORDER = [CATEGORICAL.blue, CATEGORICAL.orange, CATEGORICAL.pink, CATEGORICAL.violet, CATEGORICAL.teal, CATEGORICAL.green];

function useColor() {
  const theme = useTheme();
  const semantic: Record<string, string> = {
    attention: theme.palette.error.main,
    warning: theme.palette.warning.main,
    success: theme.palette.success.main,
    neutral: theme.palette.grey[500],
  };
  return (name: string, index: number) => semantic[name] ?? CATEGORICAL[name as keyof typeof CATEGORICAL] ?? ORDER[index % ORDER.length]!;
}

const rowsOf = (rows: unknown): Record<string, unknown>[] => (Array.isArray(rows) ? rows.filter((row): row is Record<string, unknown> => !!row && typeof row === "object") : []);
const timeOf = (value: unknown): number => (typeof value === "number" ? value : Date.parse(String(value)));
const shortDate = (value: Date) => value.toLocaleDateString(undefined, { month: "short", day: "numeric" });

function NoData({ height }: { height: number }) {
  return (
    <Box sx={{ height, display: "grid", placeItems: "center" }}>
      <Typography variant="body2" color="text.secondary">
        No data to chart
      </Typography>
    </Box>
  );
}

function TimeseriesImpl({ props }: CatalogComponentProps<TimeseriesChartProps>) {
  const color = useColor();
  const rows = rowsOf(props.rows)
    .map((row) => ({ row, t: timeOf(row[props.timeField]) }))
    .filter(({ t }) => Number.isFinite(t))
    .sort((a, b) => a.t - b.t);
  if (rows.length === 0) return <NoData height={props.height} />;
  const fmt = (value: number | null) => (value === null ? "" : formatValue(value, props.format));
  const valueAxis = [{ valueFormatter: (value: number) => formatValue(value, props.format), label: props.yAxisName, width: 56 }];
  const series = props.series.map((s, index) => ({
    label: s.label ?? s.field,
    color: color(s.color, index),
    data: rows.map(({ row }) => {
      const v = Number(row[s.field]);
      return Number.isFinite(v) ? v : null;
    }),
    valueFormatter: fmt,
  }));
  const thresholds = props.thresholds.map((threshold, index) => (
    <ChartsReferenceLine
      key={index}
      y={threshold.value}
      label={threshold.label}
      labelAlign="end"
      lineStyle={{ stroke: color(threshold.color, index), strokeDasharray: "4 4" }}
      labelStyle={{ fontSize: 11, fill: color(threshold.color, index) }}
    />
  ));
  const hideLegend = series.length < 2;

  if (props.type === "bar") {
    return (
      <BarChart
        height={props.height}
        hideLegend={hideLegend}
        xAxis={[{ scaleType: "band", data: rows.map(({ t }) => new Date(t)), valueFormatter: shortDate, label: props.xAxisName }]}
        yAxis={valueAxis}
        series={series.map((s) => ({ ...s, stack: "total" }))}
        borderRadius={3}
        grid={{ horizontal: true }}
      >
        {thresholds}
      </BarChart>
    );
  }
  return (
    <LineChart
      height={props.height}
      hideLegend={hideLegend}
      xAxis={[{ scaleType: "time", data: rows.map(({ t }) => new Date(t)), valueFormatter: shortDate, label: props.xAxisName }]}
      yAxis={valueAxis}
      series={series.map((s) => ({ ...s, showMark: false, area: series.length === 1, curve: "monotoneX" as const }))}
      grid={{ horizontal: true }}
      sx={{ "& .MuiAreaElement-root": { fillOpacity: 0.12 } }}
    >
      {thresholds}
    </LineChart>
  );
}

function CategoryImpl({ props }: CatalogComponentProps<CategoryChartProps>) {
  const color = useColor();
  const rows = rowsOf(props.rows);
  if (rows.length === 0) return <NoData height={props.height} />;
  const categories = rows.map((row) => String(row[props.categoryField] ?? ""));
  const fmt = (value: number | null) => (value === null ? "" : formatValue(value, props.format));

  if (props.type === "donut") {
    const s = props.series[0]!;
    const outer = props.height / 2 - 36;
    return (
      <PieChart
        height={props.height}
        slotProps={{ legend: { direction: "horizontal", position: { vertical: "bottom", horizontal: "center" } } }}
        series={[
          {
            innerRadius: outer * 0.62,
            outerRadius: outer,
            paddingAngle: 1.5,
            cornerRadius: 3,
            valueFormatter: (item: { value: number }) => fmt(item.value),
            data: rows.map((row, index) => ({ id: index, label: categories[index], value: Number(row[s.field]) || 0, color: color("auto", index) })),
          },
        ]}
      />
    );
  }

  const horizontal = props.type === "horizontal";
  const band = [{ scaleType: "band" as const, data: categories }];
  // Horizontal bars put category names on the y axis: give them room so they aren't cut off.
  const labelWidth = Math.min(160, 16 + 7 * Math.max(0, ...categories.map((c) => c.length)));
  const value = [{ valueFormatter: (v: number) => formatValue(v, props.format) }];
  return (
    <BarChart
      height={props.height}
      layout={horizontal ? "horizontal" : "vertical"}
      hideLegend={props.series.length < 2}
      xAxis={horizontal ? value : band}
      yAxis={horizontal ? [{ ...band[0]!, width: labelWidth }] : value}
      borderRadius={4}
      grid={horizontal ? { vertical: true } : { horizontal: true }}
      series={props.series.map((s, index) => ({
        label: s.label ?? s.field,
        color: color(s.color, index),
        stack: props.type === "stacked" ? "total" : undefined,
        valueFormatter: fmt,
        data: rows.map((row) => Number(row[s.field]) || 0),
      }))}
    />
  );
}

export const MuiTimeseriesChart = withLoading(TimeseriesImpl);
export const MuiCategoryChart = withLoading(CategoryImpl);
