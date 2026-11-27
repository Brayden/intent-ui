import { Button, LinkButton } from "@cloudflare/kumo/components/button";
import type { ButtonProps } from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../catalog/types";
import { useBlock, useOptionalDispatch } from "../context";
import { ICONS } from "./icons";

/** Kumo `Button` exposed to the catalog: clicking dispatches the node's action, or opens `href`. */
export function KumoButton({ nodeId, node, props, scope }: CatalogComponentProps<ButtonProps>) {
  const { block } = useBlock();
  const dispatch = useOptionalDispatch();
  const { action } = node;
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const icon = Icon ? <Icon size={props.size === "lg" ? 18 : 16} /> : undefined;
  const onClick = () => action && dispatch && void dispatch(action, { blockId: block.id, nodeId, scope });

  if (props.href) {
    return (
      <LinkButton variant={props.variant} size={props.size} icon={icon} href={props.href} external>
        {props.label}
      </LinkButton>
    );
  }
  // Icon-only: the label is its accessible name and (via `title`) its tooltip.
  if (props.iconOnly && icon) {
    return <Button variant={props.variant} size={props.size} shape="square" icon={icon} title={props.label} aria-label={props.label} disabled={!action} onClick={onClick} />;
  }
  return (
    <Button variant={props.variant} size={props.size} icon={icon} disabled={!action} onClick={onClick}>
      {props.label}
    </Button>
  );
}
