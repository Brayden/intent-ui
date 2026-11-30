import { Loader } from "@cloudflare/kumo/components/loader";
import { Empty } from "@cloudflare/kumo/components/empty";
import { Component, lazy, Suspense, type ComponentType, type ReactNode } from "react";
import type { CatalogComponentProps } from "../catalog/types";
import { useInputStatus } from "../context";

/*
 * Chart catalog types. ECharts is large, so the implementations load on first use: pages without
 * charts never download it. Needs the `echarts` package installed (a peer dependency of the SDK).
 */

const charts = () => import("./chartsImpl");
const TimeseriesImpl = lazy(() => charts().then((m) => ({ default: m.TimeseriesChartImpl })));
const CategoryImpl = lazy(() => charts().then((m) => ({ default: m.CategoryChartImpl })));
const SankeyImpl = lazy(() => charts().then((m) => ({ default: m.SankeyChartImpl })));
const ChartImpl = lazy(() => charts().then((m) => ({ default: m.ChartImpl })));
const GlobeImpl = lazy(() => charts().then((m) => ({ default: m.GlobeMapImpl })));

/** A chart that fails (bad options, ECharts missing) shows a message instead of breaking the page. */
class ChartBoundary extends Component<{ height: number; children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }
  render() {
    if (this.state.error === null) return this.props.children;
    return (
      <div className="flex items-center justify-center" style={{ height: this.props.height }}>
        <Empty size="sm" title="This chart couldn't be drawn" description={this.state.error} />
      </div>
    );
  }
}

/** Reserves the chart's height while it (or its data) loads, so the page doesn't jump. */
export function withLoading<P extends { height?: number; requires?: string[] }>(Impl: ComponentType<CatalogComponentProps<P>>) {
  return function Chart(props: CatalogComponentProps<P>) {
    const status = useInputStatus(props.props.requires ?? []);
    const placeholder = (
      <div className="flex items-center justify-center" style={{ height: props.props.height ?? 280 }}>
        <Loader />
      </div>
    );
    if (status.loading) return placeholder;
    return (
      <ChartBoundary height={props.props.height ?? 280}>
        <Suspense fallback={placeholder}>
          <Impl {...props} />
        </Suspense>
      </ChartBoundary>
    );
  };
}

export const KumoTimeseriesChart = withLoading(TimeseriesImpl);
export const KumoCategoryChart = withLoading(CategoryImpl);
export const KumoSankeyChart = withLoading(SankeyImpl);
export const KumoChart = withLoading(ChartImpl);
export const KumoGlobeMap = withLoading(GlobeImpl);
