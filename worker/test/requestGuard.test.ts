import { describe, expect, test } from "bun:test";
import { HttpError, readJson } from "../lib/http";
import { assertSameSiteRequest } from "../lib/requestGuard";
import { z } from "zod";

const post = (headers: Record<string, string>) => new Request("https://app.example.com/intent-ui/api/workspaces", { method: "POST", headers });
const refused = (request: Request, allowed?: string[]) => {
  try {
    assertSameSiteRequest(request, allowed);
    return false;
  } catch (error) {
    return error instanceof HttpError && error.status === 403;
  }
};

describe("assertSameSiteRequest", () => {
  test("allows same-origin and listed origins", () => {
    expect(refused(post({ origin: "https://app.example.com" }))).toBe(false);
    expect(refused(post({ origin: "https://www.example.com" }), ["https://www.example.com"])).toBe(false);
  });

  test("refuses other origins and cross-site requests without Origin", () => {
    expect(refused(post({ origin: "https://evil.test" }))).toBe(true);
    expect(refused(post({ origin: "null" }))).toBe(true);
    expect(refused(post({ "sec-fetch-site": "cross-site" }))).toBe(true);
  });

  test("lets reads and non-browser clients through", () => {
    expect(refused(new Request("https://app.example.com/x", { headers: { origin: "https://evil.test" } }))).toBe(false);
    expect(refused(post({}))).toBe(false);
  });
});

describe("readJson", () => {
  test("requires application/json", async () => {
    const form = new Request("https://a.test", { method: "POST", headers: { "content-type": "text/plain" }, body: '{"a":1}' });
    await expect(readJson(form, z.object({ a: z.number() }))).rejects.toMatchObject({ status: 415 });
    const json = new Request("https://a.test", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: '{"a":1}' });
    expect(await readJson(json, z.object({ a: z.number() }))).toEqual({ a: 1 });
  });
});
