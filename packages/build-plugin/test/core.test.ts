import { describe, expect, test } from "bun:test";
import { elementId, shortHash, SOURCE_ATTRIBUTE, tagSource } from "../src/core";

const source = `
export function Card({ items }) {
  return (
    <section>
      <h2>Title</h2>
      {items.map((item) => <p key={item}>{item}</p>)}
      <Protected reason="Billing"><div>secret</div></Protected>
    </section>
  );
}
`;

describe("tagSource", () => {
  test("tags elements with hashed component ids, in order, skipping protected subtrees", async () => {
    const result = await tagSource(source, "src/Card.tsx", { sourceMaps: false });
    const ids = [...(result?.code ?? "").matchAll(/data-iui-id="([^"]+)"/g)].map((m) => m[1]);
    const component = shortHash("src/Card.tsx:Card");
    // section, h2, p (inside the map callback, still Card's), then nothing inside <Protected>.
    expect(ids).toEqual([`${component}.0`, `${component}.1`, `${component}.2`]);
    expect(result?.code).not.toContain("src/Card.tsx");
  });

  test("adds the readable id only in development", async () => {
    const dev = await tagSource(source, "src/Card.tsx", { sourceMaps: false, development: true });
    expect(dev?.code).toContain(`${SOURCE_ATTRIBUTE}="src/Card.tsx:Card:0"`);
  });

  test("ids are stable and short", () => {
    expect(elementId("src/Card.tsx", "Card", 3)).toBe(elementId("src/Card.tsx", "Card", 3));
    expect(shortHash("src/Card.tsx:Card")).toMatch(/^[0-9a-z]{7}$/);
    expect(shortHash("a")).not.toBe(shortHash("b"));
  });
});
