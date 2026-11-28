import { Input, InputGroup } from "@cloudflare/kumo/components/input";
import { Toolbar } from "@cloudflare/kumo/components/toolbar";
import { ICONS } from "../../kumo/icons";
import { useInToolbar } from "../../kumo/toolbar";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { TextInputProps } from "../../../../../shared/catalog";
import type { CatalogComponentProps } from "../../catalog/types";
import { useBlock, useDispatch } from "../../context";
import { resolvePath } from "../../lib/resolve";

const LIVE_DELAY_MS = 350;

/**
 * A text input's value and handlers for `bind` (ADR 0013), shared by every component pack. /ui/
 * binds save as you type. /route/ binds change the page URL (and so what data loads): on Enter, or
 * as you type with `live`. Enter then fires the node's action.
 */
export function useTextBinding({ nodeId, node, props, scope }: Pick<CatalogComponentProps<TextInputProps>, "nodeId" | "node" | "props" | "scope">) {
  const { block } = useBlock();
  const dispatch = useDispatch();
  const bound = resolvePath(props.bind, scope);
  const committed = bound === undefined || bound === null ? "" : String(bound);
  const [draft, setDraft] = useState(committed);
  const isRoute = props.bind.startsWith("/route/");
  const origin = { blockId: block.id, nodeId, scope };

  // Follow outside changes (back/forward, another control writing the same value).
  useEffect(() => setDraft(committed), [committed]);

  const write = (value: string, replace: boolean) =>
    dispatch({ name: "set", params: { path: props.bind, value, replace } }, origin);

  // Live route binds: update the URL after a pause. A burst of typing adds one history entry and
  // then updates it, so Back returns to the previous search rather than each keystroke.
  const latestWrite = useRef(write);
  latestWrite.current = write;
  const typing = useRef(false);
  useEffect(() => {
    if (!isRoute || !props.live || draft === committed) return;
    const timer = setTimeout(() => {
      void latestWrite.current(draft, typing.current);
      typing.current = true;
    }, LIVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [draft, committed, isRoute, props.live]);

  const onChange = (value: string) => {
    setDraft(value);
    if (!isRoute) void write(value, true);
  };

  const onEnter = async () => {
    typing.current = false;
    if (isRoute && draft !== committed) await write(draft, false);
    if (node.action) await dispatch(node.action, origin);
  };

  return {
    value: draft,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      void onEnter();
    },
    onBlur: () => {
      typing.current = false;
    },
  };
}

/** A Kumo input bound to `bind`; see useTextBinding. */
export function BoundTextInput(component: CatalogComponentProps<TextInputProps>) {
  const { props } = component;
  const binding = useTextBinding(component);
  const inputProps = {
    "aria-label": props.label ? undefined : props.placeholder,
    placeholder: props.placeholder,
    type: props.type,
    ...binding,
  };
  const inToolbar = useInToolbar();
  const Icon = props.icon ? ICONS[props.icon] : undefined;
  // In a Toolbar: its flush input (Kumo's pattern); the label becomes the accessible name.
  if (inToolbar) {
    const named = { ...inputProps, "aria-label": props.label ?? props.placeholder };
    if (Icon || props.prefix || props.suffix) {
      return (
        <Toolbar.InputGroup aria-label={named["aria-label"]}>
          {Icon && (
            <InputGroup.Addon>
              <Icon size={16} />
            </InputGroup.Addon>
          )}
          {props.prefix && <InputGroup.Addon>{props.prefix}</InputGroup.Addon>}
          <InputGroup.Input {...named} />
          {props.suffix && <InputGroup.Addon align="end">{props.suffix}</InputGroup.Addon>}
        </Toolbar.InputGroup>
      );
    }
    return <Toolbar.Input {...named} />;
  }
  // Addons (an icon, fixed text before or after the value) need Kumo's InputGroup.
  if (Icon || props.prefix || props.suffix) {
    return (
      <InputGroup label={props.label} description={props.description} size={props.size}>
        {Icon && (
          <InputGroup.Addon>
            <Icon size={16} />
          </InputGroup.Addon>
        )}
        {props.prefix && <InputGroup.Addon>{props.prefix}</InputGroup.Addon>}
        <InputGroup.Input {...inputProps} />
        {props.suffix && <InputGroup.Addon align="end">{props.suffix}</InputGroup.Addon>}
      </InputGroup>
    );
  }
  return <Input label={props.label} description={props.description} size={props.size} {...inputProps} />;
}
