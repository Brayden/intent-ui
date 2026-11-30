import { Banner } from "@cloudflare/kumo/components/banner";
import { Breadcrumbs } from "@cloudflare/kumo/components/breadcrumbs";
import { ClipboardText } from "@cloudflare/kumo/components/clipboard-text";
import { CloudflareLogo } from "@cloudflare/kumo/components/cloudflare-logo";
import { Code, CodeBlock } from "@cloudflare/kumo/components/code";
import { Empty } from "@cloudflare/kumo/components/empty";
import { InlineCopyText } from "@cloudflare/kumo/components/inline-copy-text";
import { Label } from "@cloudflare/kumo/components/label";
import { Link } from "@cloudflare/kumo/components/link";
import { Loader, SkeletonLine } from "@cloudflare/kumo/components/loader";
import { Meter } from "@cloudflare/kumo/components/meter";
import { Tooltip } from "@cloudflare/kumo/components/tooltip";
import { Fragment } from "react";
import type {
  BannerProps,
  BreadcrumbsProps,
  ClipboardTextProps,
  CloudflareLogoProps,
  CodeProps,
  CrumbProps,
  EmptyProps,
  IconProps,
  InlineCopyTextProps,
  LabelProps,
  LinkProps,
  LoaderProps,
  MeterProps,
  SkeletonLineProps,
  TooltipProps,
} from "../../../../shared/catalog";
import type { CatalogComponentProps } from "../catalog/types";
import { useCurrentPage } from "../context";
import { leadsTo } from "../lib/currentPage";
import { formatValue } from "../lib/format";
import type { Scope } from "../lib/resolve";
import { useChildAction } from "./childAction";
import { ControlSlotProvider } from "./toolbar";
import { ICONS } from "./icons";

const text = (value: unknown) => (value === undefined || value === null ? "" : typeof value === "string" ? value : formatValue(value));
const isSafeHref = (href: unknown): href is string => typeof href === "string" && /^(https:|mailto:)/.test(href);

const TONE = {
  default: "text-kumo-default",
  subtle: "text-kumo-subtle",
  brand: "text-kumo-brand",
  success: "text-kumo-success",
  warning: "text-kumo-warning",
  danger: "text-kumo-danger",
} as const;

export function KumoIcon({ props }: CatalogComponentProps<IconProps>) {
  const Icon = ICONS[props.name];
  return <Icon size={props.size} className={`shrink-0 ${TONE[props.tone]}`} aria-hidden />;
}

export function KumoBanner({ node, props, scope, renderNode }: CatalogComponentProps<BannerProps>) {
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  // Buttons in a banner draw as Banner.Action, styled for its variant (see toolbar.ts).
  const actions = node.children?.length ? (
    <ControlSlotProvider value="banner">
      <div className="flex gap-2">{node.children.map((id) => renderNode(id, scope))}</div>
    </ControlSlotProvider>
  ) : undefined;
  return (
    <Banner
      variant={props.variant}
      icon={Icon ? <Icon size={18} /> : undefined}
      title={props.title === undefined ? undefined : text(props.title)}
      description={props.description === undefined ? undefined : text(props.description)}
      action={actions}
    />
  );
}

export function KumoEmpty({ node, props, scope, renderNode }: CatalogComponentProps<EmptyProps>) {
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  return (
    <Empty
      size={props.size}
      icon={Icon ? <Icon size={32} /> : undefined}
      title={props.title}
      description={props.description}
      commandLine={props.commandLine}
      contents={node.children?.length ? <div className="flex gap-2">{node.children.map((id) => renderNode(id, scope))}</div> : undefined}
    />
  );
}

export function KumoMeter({ props }: CatalogComponentProps<MeterProps>) {
  const value = Number(props.value ?? 0);
  const max = props.max === undefined || props.max === null ? 100 : Number(props.max);
  const custom =
    props.valueLabel !== undefined && props.valueLabel !== null
      ? text(props.valueLabel)
      : props.format
        ? `${formatValue(value, props.format)} / ${formatValue(max, props.format)}`
        : undefined;
  return <Meter label={props.label} value={Number.isFinite(value) ? value : 0} max={max} min={props.min} showValue={props.showValue} customValue={custom} />;
}

export function KumoCode({ props }: CatalogComponentProps<CodeProps>) {
  const code = typeof props.code === "string" ? props.code : props.code === undefined ? "" : JSON.stringify(props.code, null, 2);
  const lang = props.lang ?? (typeof props.code === "object" ? "jsonc" : undefined);
  return props.block ? <CodeBlock code={code} lang={lang} /> : <Code code={code} lang={lang} />;
}

export function KumoClipboardText({ props }: CatalogComponentProps<ClipboardTextProps>) {
  return <ClipboardText text={text(props.text)} textToCopy={props.copyValue === undefined ? undefined : text(props.copyValue)} masked={props.masked} size={props.size} />;
}

export function KumoInlineCopyText({ props }: CatalogComponentProps<InlineCopyTextProps>) {
  return (
    <InlineCopyText variant={props.variant}>
      {text(props.text)}
    </InlineCopyText>
  );
}

export function KumoLink({ node, props, fireAction }: CatalogComponentProps<LinkProps>) {
  const current = leadsTo(node.action, useCurrentPage());
  if (isSafeHref(props.href)) {
    return (
      <Link href={props.href} variant={props.variant} target="_blank" rel="noreferrer">
        {text(props.text ?? props.href)}
      </Link>
    );
  }
  return (
    <Link
      href="#"
      // A link to the page being shown is marked as the current one (e.g. in an app shell's navigation).
      variant={current ? "current" : props.variant}
      aria-current={current ? "page" : undefined}
      onClick={(event) => {
        event.preventDefault();
        if (node.action) void fireAction();
      }}
    >
      {text(props.text)}
    </Link>
  );
}

export function KumoBreadcrumbs({ props, childNodes, scope }: CatalogComponentProps<BreadcrumbsProps>) {
  return (
    <Breadcrumbs size={props.size}>
      {childNodes.map((child, index) => {
        const crumb = child.props as CrumbProps;
        const Icon = crumb.icon ? ICONS[crumb.icon] : undefined;
        const last = index === childNodes.length - 1;
        return (
          <Fragment key={child.id}>
            {index > 0 && <Breadcrumbs.Separator />}
            {last ? (
              <Breadcrumbs.Current>{text(crumb.label)}</Breadcrumbs.Current>
            ) : (
              <CrumbLink id={child.id} scope={scope} crumb={crumb} icon={Icon ? <Icon size={16} /> : undefined} />
            )}
          </Fragment>
        );
      })}
    </Breadcrumbs>
  );
}

/** A non-final crumb: its href, or its node's action. */
function CrumbLink({ id, scope, crumb, icon }: { id: string; scope: Scope; crumb: CrumbProps; icon: React.ReactNode }) {
  const fire = useChildAction(id, scope);
  return (
    // Breadcrumbs.Link takes no click handler: catch the click around it for in-app actions.
    <span
      className="contents"
      onClickCapture={(event) => {
        if (crumb.href) return;
        event.preventDefault();
        void fire();
      }}
    >
      <Breadcrumbs.Link href={crumb.href && isSafeHref(crumb.href) ? crumb.href : "#"} icon={icon}>
        {text(crumb.label)}
      </Breadcrumbs.Link>
    </span>
  );
}

export function KumoLoader({ props }: CatalogComponentProps<LoaderProps>) {
  return <Loader size={props.size} />;
}

export function KumoSkeletonLine({ props }: CatalogComponentProps<SkeletonLineProps>) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: props.lines }, (_, i) => (
        <SkeletonLine key={i} minWidth={40} maxWidth={i === props.lines - 1 ? 60 : 100} />
      ))}
    </div>
  );
}

export function KumoLabel({ props }: CatalogComponentProps<LabelProps>) {
  return (
    <Label tooltip={props.tooltip} showOptional={props.optional}>
      {text(props.text)}
    </Label>
  );
}

export function KumoTooltip({ node, props, scope, renderNode }: CatalogComponentProps<TooltipProps>) {
  return (
    <Tooltip content={text(props.content)} side={props.side}>
      <span className="inline-flex">{node.children?.map((id) => renderNode(id, scope))}</span>
    </Tooltip>
  );
}

export function KumoCloudflareLogo({ props }: CatalogComponentProps<CloudflareLogoProps>) {
  return <CloudflareLogo variant={props.variant} height={props.height} />;
}
