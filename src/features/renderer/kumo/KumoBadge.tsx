import { Badge } from "@cloudflare/kumo/components/badge";
import type { BadgeProps } from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../catalog/types";
import { formatValue } from "../lib/format";
import { ICONS } from "./icons";

/** Kumo `Badge` exposed to the catalog with a data-friendly `text` prop. */
export function KumoBadge({ props }: CatalogComponentProps<BadgeProps>) {
  const text = formatValue(props.text);
  const variant = props.variantMap?.[text] ?? props.variant;
  if (props.appearance === "dot") {
    return (
      <Badge variant={variant} appearance="dot">
        {text}
      </Badge>
    );
  }
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  return (
    <Badge variant={variant} icon={Icon ? <Icon size={12} /> : undefined}>
      {text}
    </Badge>
  );
}
