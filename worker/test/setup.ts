import { mock } from "bun:test";

/** `cloudflare:workers` only exists in the Workers runtime; tests never construct Durable Objects. */
void mock.module("cloudflare:workers", () => ({ DurableObject: class {} }));
