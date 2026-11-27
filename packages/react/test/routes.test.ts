import { describe, expect, test } from "bun:test";
import { appliesOn, matchesRoute, routeFor } from "../src/routes";

describe("matchesRoute", () => {
  test("matches literal and :param segments", () => {
    expect(matchesRoute("/users/:id", "/users/42")).toBe(true);
    expect(matchesRoute("/users/:id", "/users/42/")).toBe(true);
    expect(matchesRoute("/users/:id", "/users")).toBe(false);
    expect(matchesRoute("/users/:id", "/users/42/edit")).toBe(false);
    expect(matchesRoute("/users/:id", "/teams/42")).toBe(false);
  });

  test("a final * matches the rest, including nothing", () => {
    expect(matchesRoute("/docs/*", "/docs/a/b")).toBe(true);
    expect(matchesRoute("/docs/*", "/docs")).toBe(true);
    expect(matchesRoute("/docs/*", "/blog/a")).toBe(false);
  });
});

describe("routeFor", () => {
  test("uses the first matching pattern, else the exact path", () => {
    expect(routeFor("/users/42", ["/users/new", "/users/:id"])).toBe("/users/:id");
    expect(routeFor("/billing", ["/users/:id"])).toBe("/billing");
    expect(routeFor("/billing")).toBe("/billing");
  });
});

describe("appliesOn", () => {
  test("exact paths, patterns, and patches for every page", () => {
    expect(appliesOn(undefined, "/anything")).toBe(true);
    expect(appliesOn("/billing", "/billing")).toBe(true);
    expect(appliesOn("/billing", "/billing/invoices")).toBe(false);
    expect(appliesOn("/users/:id", "/users/7")).toBe(true);
  });
});
