import { Text } from "@cloudflare/kumo/components/text";
import type { TextProps } from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../catalog/types";
import { formatValue } from "../lib/format";

const HEADING_TAG = { heading1: "h1", heading2: "h2", heading3: "h3" } as const;

/** Kumo `Text` exposed to the catalog with a data-friendly `text` prop. */
export function KumoText({ props }: CatalogComponentProps<TextProps>) {
  const content = `${props.prefix ?? ""}${formatValue(props.text, props.format)}${props.suffix ?? ""}`;
  if (props.variant === "heading1" || props.variant === "heading2" || props.variant === "heading3") {
    return (
      <Text variant={props.variant} as={HEADING_TAG[props.variant]}>
        {content}
      </Text>
    );
  }
  if (props.variant === "mono" || props.variant === "mono-secondary") return <Text variant={props.variant}>{content}</Text>;
  return (
    <Text variant={props.variant} size={props.size} bold={props.bold}>
      {content}
    </Text>
  );
}
