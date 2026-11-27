import { z } from "zod";
import type { CatalogSpec } from "../types";
import { ChartColorSchema, FormatSchema } from "./common";

/*
 * Charts from rows in the view model: bind `rows` to a list of records and name the fields to
 * plot. Rendered with Kumo's ECharts components, in Kumo's chart palette (light and dark).
 */

const SeriesSchema = z.object({
  field: z.string().describe("Numeric field on each row."),
  label: z.string().optional(),
  color: ChartColorSchema.default("auto"),
});

const days = (n: number, f: (i: number) => Record<string, unknown>) =>
  Array.from({ length: n }, (_, i) => ({ day: `2026-11-${String(i + 1).padStart(2, "0")}`, ...f(i) }));
const traffic = days(14, (i) => ({ requests: Math.round(820_000 + 140_000 * Math.sin(i / 2) + i * 9_000), errors: Math.round(3_200 + 1_400 * Math.cos(i / 3)) }));

export const TimeseriesChartPropsSchema = z.object({
  rows: z.unknown().describe("Bound list of records, one per point in time."),
  /** Field holding the time: an ISO date/time string or epoch milliseconds. */
  timeField: z.string(),
  series: z.array(SeriesSchema).min(1),
  type: z.enum(["line", "bar"]).default("line"),
  yAxisName: z.string().optional(),
  xAxisName: z.string().optional(),
  format: FormatSchema.default("compact"),
  thresholds: z.array(z.object({ value: z.number(), label: z.string().optional(), color: ChartColorSchema.default("attention") })).default([]),
  height: z.number().min(120).max(600).default(280),
  requires: z.array(z.string()).default([]),
});
export type TimeseriesChartProps = z.infer<typeof TimeseriesChartPropsSchema>;
export const timeseriesChartSpec: CatalogSpec = {
  type: "TimeseriesChart",
  description:
    "Values over time as lines or bars, one series per numeric field (e.g. requests and errors per day). Rows must be sorted by time; aggregate in the view (JSONata) to one row per period. Add `thresholds` for limits or SLOs.",
  props: TimeseriesChartPropsSchema,
  example: {
    root: "c",
    nodes: { c: { type: "TimeseriesChart", props: { rows: { path: "/daily" }, timeField: "day", series: [{ field: "requests", label: "Requests" }, { field: "errors", label: "Errors", color: "attention" }], yAxisName: "Count" } } },
    data: { daily: traffic },
  },
};

export const CategoryChartPropsSchema = z.object({
  rows: z.unknown().describe("Bound list of records, one per category."),
  categoryField: z.string(),
  series: z.array(SeriesSchema).min(1),
  /** `bar` (side by side), `stacked` (bars that sum), `horizontal`, or `donut` (first series only, parts of a whole). */
  type: z.enum(["bar", "stacked", "horizontal", "donut"]).default("bar"),
  format: FormatSchema.default("compact"),
  height: z.number().min(120).max(600).default(280),
  requires: z.array(z.string()).default([]),
});
export type CategoryChartProps = z.infer<typeof CategoryChartPropsSchema>;
export const categoryChartSpec: CatalogSpec = {
  type: "CategoryChart",
  description:
    "Compare values across categories: bars (several series side by side or `stacked`), `horizontal` bars for long names or rankings, or a `donut` for parts of a whole (2–6 parts). Sort rows in the view.",
  props: CategoryChartPropsSchema,
  example: {
    root: "g",
    nodes: {
      g: { type: "Grid", props: { variant: "2up" }, children: ["bar", "donut"] },
      bar: { type: "CategoryChart", props: { rows: { path: "/byWorker" }, categoryField: "name", series: [{ field: "requests", label: "Requests" }], type: "horizontal" } },
      donut: { type: "CategoryChart", props: { rows: { path: "/byStatus" }, categoryField: "status", series: [{ field: "count" }], type: "donut" } },
    },
    data: {
      byWorker: [
        { name: "api-gateway", requests: 820_000 },
        { name: "image-resizer", requests: 410_000 },
        { name: "auth", requests: 260_000 },
        { name: "cron-cleanup", requests: 1_400 },
      ],
      byStatus: [
        { status: "Healthy", count: 9 },
        { status: "Degraded", count: 2 },
        { status: "Failing", count: 1 },
      ],
    },
  },
};

export const SankeyChartPropsSchema = z.object({
  rows: z.unknown().describe("Bound list of flows: one record per link."),
  sourceField: z.string(),
  targetField: z.string(),
  valueField: z.string(),
  format: FormatSchema.default("compact"),
  height: z.number().min(160).max(700).default(320),
});
export type SankeyChartProps = z.infer<typeof SankeyChartPropsSchema>;
export const sankeyChartSpec: CatalogSpec = {
  type: "SankeyChart",
  description: "Flows between stages, e.g. requests from country → data center → Worker. Each row is one link with a source, target and value.",
  props: SankeyChartPropsSchema,
  example: {
    root: "s",
    nodes: { s: { type: "SankeyChart", props: { rows: { path: "/flows" }, sourceField: "from", targetField: "to", valueField: "requests" } } },
    data: {
      flows: [
        { from: "Cache", to: "Hit", requests: 620_000 },
        { from: "Cache", to: "Miss", requests: 180_000 },
        { from: "Miss", to: "api-gateway", requests: 150_000 },
        { from: "Miss", to: "image-resizer", requests: 30_000 },
      ],
    },
  },
};

export const ChartPropsSchema = z.object({
  /** ECharts options (JSON only). Series colours default to Kumo's palette. */
  options: z.record(z.string(), z.unknown()),
  height: z.number().min(120).max(700).default(300),
});
export type ChartProps = z.infer<typeof ChartPropsSchema>;
export const chartSpec: CatalogSpec = {
  type: "Chart",
  description:
    "Escape hatch: any ECharts chart from an `options` object (scatter, heatmap, gauge…). Prefer TimeseriesChart, CategoryChart or SankeyChart, which follow Kumo's design; values inside `options` may be bound with paths.",
  props: ChartPropsSchema,
  example: {
    root: "c",
    nodes: {
      c: {
        type: "Chart",
        props: {
          options: {
            xAxis: { type: "value", name: "CPU ms" },
            yAxis: { type: "value", name: "Duration ms" },
            series: [{ type: "scatter", data: { path: "/points" } }],
          },
        },
      },
    },
    data: { points: [[3, 40], [5, 52], [8, 61], [12, 95], [4, 38], [9, 70], [15, 120]] },
  },
};

export const GlobeMapPropsSchema = z.object({
  rows: z.unknown().describe("Bound list of places, one record per marker."),
  latitudeField: z.string(),
  longitudeField: z.string(),
  labelField: z.string(),
  descriptionField: z.string().optional(),
  height: z.number().min(200).max(700).default(360),
  autoRotate: z.boolean().default(true),
});
export type GlobeMapProps = z.infer<typeof GlobeMapPropsSchema>;
export const globeMapSpec: CatalogSpec = {
  type: "GlobeMap",
  description: "A rotating globe with markers at latitude/longitude, e.g. data centers or customers by city.",
  props: GlobeMapPropsSchema,
  example: {
    root: "g",
    nodes: { g: { type: "GlobeMap", props: { rows: { path: "/places" }, latitudeField: "lat", longitudeField: "lng", labelField: "city", descriptionField: "note" } } },
    data: {
      places: [
        { city: "San Francisco", lat: 37.77, lng: -122.42, note: "SFO · 1.2M requests" },
        { city: "London", lat: 51.51, lng: -0.13, note: "LHR · 940k requests" },
        { city: "Singapore", lat: 1.35, lng: 103.82, note: "SIN · 610k requests" },
        { city: "São Paulo", lat: -23.55, lng: -46.63, note: "GRU · 320k requests" },
      ],
    },
  },
};

export const chartSpecs: CatalogSpec[] = [timeseriesChartSpec, categoryChartSpec, sankeyChartSpec, chartSpec, globeMapSpec];
