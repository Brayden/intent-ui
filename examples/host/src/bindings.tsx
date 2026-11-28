import { LayerCard } from "@cloudflare/kumo";
import { builtinComponent, defineBindings, formatValue } from "../../../packages/react/src";
import { StatusPill } from "./components/StatusPill";

/**
 * Acme's components for catalog types. Generated UI uses these instead of the built-in Kumo ones;
 * everything not listed keeps the default. Each binding gets the type's validated props.
 */
/** Acme's pill has five tones; other badge colours fall back to neutral. */
const TONES: Partial<Record<string, "neutral" | "success" | "warning" | "error" | "info">> = {
  success: "success",
  warning: "warning",
  error: "error",
  info: "info",
};

/** The built-in table (selection, clickable rows, formats, loading and empty states), kept as is. */
const KumoDataTable = builtinComponent("DataTable");

export const bindings = defineBindings({
  Badge: ({ props }) => <StatusPill tone={TONES[props.variant] ?? "neutral"}>{formatValue(props.text)}</StatusPill>,
  // Tables sit in a LayerCard, as on Kumo's table page (https://kumo-ui.com/components/table/).
  DataTable: (binding) => (
    <LayerCard className="overflow-hidden p-0">
      <KumoDataTable {...binding} />
    </LayerCard>
  ),
});
