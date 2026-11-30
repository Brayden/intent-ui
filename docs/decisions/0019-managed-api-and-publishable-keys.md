# ADR 0019: A managed API with publishable keys

| | |
|---|---|
| **Status** | Accepted |
| **Date** | 2026-11-27 |
| **Refines** | ADR 0018 (SDK hardening) |

## Context

Self-hosting asks a host to run a Worker with three Durable Objects, an Anthropic key and a
session function. That's too much for "try it in my app". A drop-in version needs Intent UI to
run the server, and a key the host can put in front-end code, without letting other websites or
scripts use it, or impersonate the host's users.

## Decision

**Dashboard and directory.** The site's Worker serves a dashboard API (`/api/cloud/*`): accounts
(email and PBKDF2 password, HttpOnly session cookie, lockout after repeated failures), projects,
publishable keys (`pk_live_…`, create and revoke), allowed origins, a secret key (`sk_live_…`,
shown once, rotatable), and daily usage. All of it lives in one `CloudDirectory` Durable Object
(SQLite), behind plain logic that tests run on bun:sqlite.

**The managed API.** `/v1/<publishable key>/*` is the Intent UI handler for that key's project:
- Every request must come from one of the project's allowed origins. Browsers report it
  truthfully, so other websites can't use the key. Preflights are answered for any origin and
  refused requests stay readable, so developers see why.
- Users are named by a token the host's backend signs with the project's secret key (HS256,
  15 minutes; `createUserToken` in `@intent-ui/server/token`), passed by the provider's
  `getToken`. Without one, a browser is an anonymous user (a random id it keeps), if the project
  allows it. User ids are prefixed with the project, so projects' data never mixes.
- Every project brings its own Anthropic API key; the service has none. The key is checked with
  Anthropic when saved, stored encrypted (AES-GCM, keyed by the `PROJECT_SECRETS_KEY` Worker
  secret), shown again only as its last four characters, and passed to that project's handler
  (with the project's chosen model) for each request. Without one, generation answers 402.
- `beforeGenerate` enforces the project's daily generation limit, which the project sets as a
  guard on its own bill; `onUsage` records tokens.
- Key settings are cached per isolate for 30 seconds.

**OAuth without a session.** The OAuth `state` carries the user it belongs to; the callback
resolves the user from it (the random part must match a sign-in that user started), so sign-in to
connected services works with token auth and on the managed API.

**SDK.** `publishableKey`, `getToken` and `apiUrl` on the provider; the endpoint becomes
`<apiUrl>/v1/<key>`.

**Domains.** One Worker, two custom domains: `intent-ui.com` serves the site, docs and dashboard
(its session cookie is host-only, so it never reaches the API), and `api.intent-ui.com` serves
only the managed API and is the SDK's default `apiUrl`. Locally and on staging, one origin serves
both and the dashboard's snippet sets `apiUrl` to it.

## Consequences

- A host needs only the client packages and a key. Self-hosting stays for hosts who want their
  own infrastructure, their API as tools, or their own component types.
- Not yet in managed mode: host API tools (needs signed webhooks or registered endpoints),
  per-project catalogs (the catalog is configured per Worker), JWKS for third-party auth, request
  signing bound to a browser key (DPoP), email verification and password reset, per-plan limits.
- One CloudDirectory instance serves every account and key lookup; key lookups are cached, but a
  large service would move keys to a replicated store (KV or D1).
- Projects' secret keys (for user tokens) are stored as-is in the CloudDirectory so tokens can be
  verified; encrypting them like the Anthropic keys is a follow-up. Losing or changing
  `PROJECT_SECRETS_KEY` makes saved Anthropic keys unreadable: projects re-enter them.
