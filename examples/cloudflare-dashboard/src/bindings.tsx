import { LayerCard } from "@cloudflare/kumo";
import { builtinComponent, defineBindings } from "@intent-ui/react";

/*
 * Your components for catalog types: generated UI uses these instead of the built-in ones. Here,
 * tables sit in a LayerCard as on Kumo's table page; map more types to your own design system.
 */

const KumoDataTable = builtinComponent("DataTable");

export const bindings = defineBindings({
  DataTable: (binding) => (
    <LayerCard className="overflow-hidden p-0">
      <KumoDataTable {...binding} />
    </LayerCard>
  ),
});
