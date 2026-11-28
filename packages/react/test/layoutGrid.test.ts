import { describe, expect, test } from "bun:test";
import { gridStyle } from "../../../src/features/renderer/lib/gridStyle";

describe("layout grid templates", () => {
  test("make the node a grid where they apply, so tracks aren't ignored on a flex node", () => {
    const { className, style } = gridStyle({ columns: { lg: "minmax(0, 1fr) 22rem" } });
    expect(className?.split(" ")).toEqual(["lg:grid", "lg:grid-cols-(--cols-lg)"]);
    expect(style).toEqual({ "--cols-lg": "minmax(0, 1fr) 22rem" });
  });

  test("columns and rows at one breakpoint add its display class once", () => {
    expect(gridStyle({ columns: { base: "1fr 1fr" }, rows: { base: "auto 1fr" } }).className).toBe("grid grid-cols-(--cols) grid-rows-(--rows)");
    expect(gridStyle(undefined)).toEqual({});
  });
});
