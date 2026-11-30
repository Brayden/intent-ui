import type { CSSProperties } from "react";
import type { Breakpoint, GridTemplate } from "../../../../shared/spec";

/*
 * Literal class names so Tailwind compiles them at build time. Each reads a CSS variable
 * that `gridStyle` sets inline, which is how runtime grid templates get responsive CSS.
 */
const COLUMN_CLASSES: Record<Breakpoint, string> = {
  base: "grid-cols-(--cols)",
  sm: "sm:grid-cols-(--cols-sm)",
  md: "md:grid-cols-(--cols-md)",
  lg: "lg:grid-cols-(--cols-lg)",
  xl: "xl:grid-cols-(--cols-xl)",
};
/**
 * A grid template only means something on a grid, so each breakpoint with tracks also turns the
 * node into one there (a layout with `flex flex-col` and `lg` columns is a column below lg and a
 * grid from lg up). Without this, tracks on a flex node were silently ignored.
 */
const DISPLAY_CLASSES: Record<Breakpoint, string> = {
  base: "grid",
  sm: "sm:grid",
  md: "md:grid",
  lg: "lg:grid",
  xl: "xl:grid",
};
const ROW_CLASSES: Record<Breakpoint, string> = {
  base: "grid-rows-(--rows)",
  sm: "sm:grid-rows-(--rows-sm)",
  md: "md:grid-rows-(--rows-md)",
  lg: "lg:grid-rows-(--rows-lg)",
  xl: "xl:grid-rows-(--rows-xl)",
};

const varName = (axis: "cols" | "rows", breakpoint: Breakpoint) =>
  breakpoint === "base" ? `--${axis}` : `--${axis}-${breakpoint}`;

/** Converts a node's grid template into classes + inline CSS variables. */
export function gridStyle(grid?: GridTemplate): { className?: string; style?: CSSProperties } {
  if (!grid) return {};
  const classes = new Set<string>();
  const style: Record<string, string> = {};
  const apply = (axis: "cols" | "rows", tracks: Partial<Record<Breakpoint, string>> | undefined) => {
    for (const [breakpoint, value] of Object.entries(tracks ?? {}) as [Breakpoint, string][]) {
      classes.add(DISPLAY_CLASSES[breakpoint]);
      classes.add((axis === "cols" ? COLUMN_CLASSES : ROW_CLASSES)[breakpoint]);
      style[varName(axis, breakpoint)] = value;
    }
  };
  apply("cols", grid.columns);
  apply("rows", grid.rows);
  return { className: [...classes].join(" "), style: style as CSSProperties };
}
