import { Loader } from "@cloudflare/kumo/components/loader";
import { Text } from "@cloudflare/kumo/components/text";
import { ArrowDownRightIcon, ArrowUpRightIcon } from "@phosphor-icons/react";
import type { CatalogComponentProps } from "../../catalog/types";
import { useInputStatus } from "../../context";
import { ICONS } from "../../kumo/icons";
import { formatValue, UNKNOWN } from "../../lib/format";
import type { StatProps } from "../../../../../shared/catalog";

/** A labelled headline number with loading, unknown, and lower-bound handling, and an optional trend. */
export function Stat({ props }: CatalogComponentProps<StatProps>) {
  const status = useInputStatus(props.requires);
  const value = status.failed ? UNKNOWN : formatValue(props.value, props.format, status.complete);
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const change = typeof props.change === "number" && Number.isFinite(props.change) ? props.change : undefined;
  const good = change === undefined || change === 0 ? undefined : (change > 0) === (props.goodWhen === "up");
  const Arrow = change !== undefined && change < 0 ? ArrowDownRightIcon : ArrowUpRightIcon;

  return (
    <div className="flex h-full flex-col gap-1 rounded-lg border border-kumo-hairline bg-kumo-base p-4">
      <div className="flex items-center justify-between gap-2">
        <Text variant="secondary" size="sm">
          {props.label}
        </Text>
        {Icon && <Icon size={16} className="shrink-0 text-kumo-subtle" aria-hidden />}
      </div>
      <div className="flex min-h-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <span className="flex items-center text-2xl font-semibold whitespace-nowrap text-kumo-default tabular-nums">{status.loading ? <Loader size={20} /> : value}</span>
        {!status.loading && change !== undefined && (
          <span className={`flex items-center gap-0.5 text-sm font-medium tabular-nums ${good === undefined ? "text-kumo-subtle" : good ? "text-kumo-success" : "text-kumo-danger"}`}>
            {change !== 0 && <Arrow size={14} aria-hidden />}
            {formatValue(Math.abs(change), props.changeFormat)}
          </span>
        )}
      </div>
      {props.hint && (
        <Text variant="secondary" size="xs">
          {props.hint}
        </Text>
      )}
    </div>
  );
}
