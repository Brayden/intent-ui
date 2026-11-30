# Introduction

Intent UI lets the people using your product change it. They right-click any part of a page and
say what they want: hide this, show these as cards, add my open tickets next to it. Or they open a
blank page and describe one. Intent UI builds it from **your** components and **your** data, saves
it for that user, and shows it every time they come back.

The SDK adds this to an existing React app with a plugin in your build and a provider around your
app, using a publishable key from the [dashboard](/dashboard). Or run the server yourself, in a
Cloudflare Worker. No rewrite, and nothing changes for users
until they ask for it.

## What your users can do

- **Change any page.** Right-click an element, describe the change, and it's applied in place:
  hidden, replaced, or with new UI next to it. Replaced UI reads the original's live content, so
  it follows your data.
- **Generate whole pages, or a whole app.** On a route you choose, users describe a page (⌘K) and
  get a real one, with data from your API and the services they connect. Or make everything on
  screen generated, navigation included.
- **Click into what doesn't exist yet.** Generated buttons and rows can carry an *intent*: the first
  click generates that UI (a dialog, a detail page), and every click after reuses it instantly.
- **Turn it all off.** A master switch shows your product exactly as you ship it.

## What stays in your control

- **Your session decides who's who.** Every user's pages and changes are their own, and you can
  limit or meter generation per user.
- **Your components draw everything.** Bind catalog types to your design system and generated UI
  looks like the rest of your product.
- **Protected areas stay put.** Wrap billing, auth, or anything sensitive in `<Protected>`: it can't
  be changed, and its content is never sent to the model.
- **Data goes through a gatekeeper.** Generated UI reads your API and connected services through
  tools you declare; writes only happen when a user clicks, and destructive ones ask first.

## The packages

| Package | What it is |
|---|---|
| `@intent-ui/react` | The provider, `<GeneratedPage>`, `<Protected>`, component bindings, the settings dialog, and `styles.css`. |
| `@intent-ui/server` | The API as a Cloudflare Worker handler: generation, data, connections and saved changes, stored in Durable Objects. |
| `@intent-ui/build-plugin` | Tags your JSX elements with stable ids so any part of a page can be targeted. Vite, webpack, Turbopack and Next.js. |

```embed
ArchitectureDiagram
```

## Requirements

- React 18 or 19, hosted anywhere.
- A publishable key from the [dashboard](/dashboard), for the managed API. Or, to
  [self-host](/docs/self-hosting): a Cloudflare Worker and an Anthropic API key.

Ready? Start with the [Quick start](/docs/quick-start), or read [How it works](/docs/concepts) first.
