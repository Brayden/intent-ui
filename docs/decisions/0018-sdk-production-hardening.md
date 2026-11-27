# ADR 0018: SDK hardening for production hosts

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-27 |
| **Refines** | The embeddable SDK (`packages/`), ADR 0014 (gatekeeper) |

## Context

The SDK scaffold worked in the example host but made choices that are unsafe or brittle in a real
product: the server handler fell back to one shared user when the host gave no `session`; any
cross-site page could post to it with the visitor's cookies; generation had no limits and kept
running after the client left; element ids carried source paths and silently retargeted after a
release; customizations matched exact URLs only; and the client assumed the History API, cookie
auth and a browser at render time. Packages installed through a script that built from source.

## Decision

**Server.** `session` is required (a missing one throws at startup). State-changing requests must
come from the same origin or `allowedOrigins`, and JSON bodies must be sent as
`application/json`. Model-backed routes are tagged with a kind (compose, page, intent, amend,
edit, research): `beforeGenerate` can refuse them, `onUsage` reports tokens per model call. Each
request has an abort signal (the client disconnecting, or a stream's write failing) that model
calls use. The default mount path is `/intent-ui/api` on both sides. `allowedOrigins` also get
CORS (with credentials), so the server can run as its own Worker with the front end hosted
anywhere; OAuth sign-ins return to the front end's page.

**Element ids.** `<hash of file and component>.<n>`, with the readable form only in development
(`data-iui-src`). Patches store a fingerprint (tag, leading text). A target found by id is used
only if its tag still matches; otherwise it's re-found among the same component's elements (same
tag and text, else the only one with that tag) and reported as relocated, or orphaned.

**Host integration.** Provider options for the host's router (`navigate`), route patterns
(`routes`: a change on /users/42 is saved for /users/:id), auth (`fetch`, `headers`), editing
permission (`canEdit`, separate from the master switch), `redact` for text sent to the model, and
`onError`. The module is `"use client"` and renders on the server without touching browser APIs.

**Catalog.** Apps add their own component types (`defineComponentType`: name, description, Zod
props) and may limit new UI to the types they support (`only`), with one `defineCatalog` passed
to both the handler and the provider. Generation is validated against the available types; saved
documents keep theirs. The provider's `fallback` ("kumo", "none" or a component) draws types the
app didn't bind; Stack and Grid render regardless.

**Distribution.** Public npm packages (`@intent-ui/*`), released by tagging `sdk-v<version>`; CI
type-checks, tests (`bun test`), checks the spec, and packs on every push.

## Consequences

- Breaking for scaffold users: customizations made with the old ids don't re-find their targets,
  and hosts must pass `session`.
- The fingerprint fallback can pick the only same-tag element in a component that was rewritten
  in a release; it never picks between several.
- Hosts on another origin than their Worker list it in `allowedOrigins` and pass `fetch` with
  credentials or `headers`.
- With token auth across domains, OAuth callbacks (a page load) don't carry the token: the server
  needs another way to recognize the user on that request, or only token-based connections.
