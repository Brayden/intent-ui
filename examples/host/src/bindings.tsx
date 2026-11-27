import { defineBindings, formatValue } from "../../../packages/react/src";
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

export const bindings = defineBindings({
  Badge: ({ props }) => <StatusPill tone={TONES[props.variant] ?? "neutral"}>{formatValue(props.text)}</StatusPill>,
});
