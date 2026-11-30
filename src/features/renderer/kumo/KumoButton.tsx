import { Banner } from "@cloudflare/kumo/components/banner";
import { Button, LinkButton } from "@cloudflare/kumo/components/button";
import { Toolbar } from "@cloudflare/kumo/components/toolbar";
import type { ButtonProps } from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../catalog/types";
import { useBlock, useOptionalDispatch } from "../context";
import { ICONS } from "./icons";
import { useControlSlot } from "./toolbar";

/** Kumo `Button` exposed to the catalog: clicking dispatches the node's action, or opens `href`. */
export function KumoButton({ nodeId, node, props, scope }: CatalogComponentProps<ButtonProps>) {
  const { block } = useBlock();
  const dispatch = useOptionalDispatch();
  const { action } = node;
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  const icon = Icon ? <Icon size={props.size === "lg" ? 18 : 16} /> : undefined;
  const onClick = () => action && dispatch && void dispatch(action, { blockId: block.id, nodeId, scope });
  const slot = useControlSlot();

  // In a Banner: Banner.Action, which takes the banner's colors (primary, secondary or ghost).
  if (slot === "banner" && !props.href) {
    const variant = props.variant === "primary" || props.variant === "ghost" ? props.variant : "secondary";
    const iconOnly = props.iconOnly && icon;
    return (
      <Banner.Action variant={variant} icon={icon} aria-label={iconOnly ? props.label : undefined} disabled={!action} onClick={onClick}>
        {iconOnly ? undefined : props.label}
      </Banner.Action>
    );
  }
  // In a Toolbar: its flush button (no variant or size of its own).
  if (slot === "toolbar") {
    if (props.href) {
      return (
        <Toolbar.Link icon={icon} href={props.href} external>
          {props.label}
        </Toolbar.Link>
      );
    }
    const iconOnly = props.iconOnly && icon;
    return (
      <Toolbar.Button icon={icon} title={iconOnly ? props.label : undefined} aria-label={iconOnly ? props.label : undefined} disabled={!action} onClick={onClick}>
        {iconOnly ? undefined : props.label}
      </Toolbar.Button>
    );
  }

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
