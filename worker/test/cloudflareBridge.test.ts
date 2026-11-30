import { describe, expect, it } from "bun:test";
import { PAGE_TOOL_DESCRIPTION_LIMIT as SDK_LIMIT, PageToolSchema } from "../../shared/api/pageTools";
import { withAccount, withInput } from "../../examples/cloudflare-dashboard/worker/args";
import { describeTool, PAGE_TOOL_DESCRIPTION_LIMIT } from "../../examples/cloudflare-dashboard/worker/bridge";

/* The Cloudflare dashboard template's bridge (examples/cloudflare-dashboard/worker). */

it("keeps the template's description limit in step with the SDK's", () => {
  expect(PAGE_TOOL_DESCRIPTION_LIMIT).toBe(SDK_LIMIT);
});

describe("describeTool", () => {
  it("keeps the guide first and fits a long upstream description in the limit", () => {
    const guide = "Read-only: our guide.";
    const description = describeTool(guide, "x".repeat(PAGE_TOOL_DESCRIPTION_LIMIT * 2));
    expect(description.startsWith(guide)).toBe(true);
    expect(description.length).toBeLessThanOrEqual(PAGE_TOOL_DESCRIPTION_LIMIT);
    expect(PageToolSchema.safeParse({ name: "cloudflare_query", description }).success).toBe(true);
  });

  it("leaves a short description whole", () => {
    expect(describeTool("Guide.", "Upstream.")).toBe("Guide.\n\nUpstream.");
  });
});

describe("withAccount", () => {
  const schema = { type: "object", properties: { code: { type: "string" }, account_id: { type: "string" } } };

  it("fills in the site's account when the tool takes one", () => {
    expect(withAccount(schema, { code: "x" }, "acc")).toEqual({ code: "x", account_id: "acc" });
  });

  it("uses the site's account while an app-wide account param is unset", () => {
    expect(withAccount(schema, { code: "x", account_id: null }, "acc")).toEqual({ code: "x", account_id: "acc" });
    expect(withAccount(schema, { code: "x", account_id: "" }, "acc")).toEqual({ code: "x", account_id: "acc" });
  });

  it("keeps an account the model chose, and leaves tools without account_id alone", () => {
    expect(withAccount(schema, { account_id: "other" }, "acc")).toEqual({ account_id: "other" });
    expect(withAccount({ type: "object", properties: { query: {} } }, { query: "q" }, "acc")).toEqual({ query: "q" });
  });
});

describe("withInput", () => {
  /** Runs the code Cloudflare would get (here: plain JavaScript, no API). */
  const run = (code: unknown) => (0, eval)(String(code))() as Promise<unknown>;

  it("hands the page's values to the code as its parameter", async () => {
    const sent = withInput({ code: "async (input) => `create ${input.name} in ${input.location}`", name: "orders", location: "weur", account_id: "acc" });
    expect(sent.account_id).toBe("acc");
    expect(Object.keys(sent).sort()).toEqual(["account_id", "code"]);
    expect(await run(sent.code)).toBe("create orders in weur");
  });

  it("keeps values as data, even when they look like code", async () => {
    const name = "x'); throw new Error('injected'); ('";
    const sent = withInput({ code: "async (input) => input.name", name });
    expect(await run(sent.code)).toBe(name);
  });

  it("leaves calls without extra values alone", () => {
    expect(withInput({ code: "async () => 1" })).toEqual({ code: "async () => 1" });
  });
});
