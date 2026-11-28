# Design rules

Colors, fonts and components keep generated UI on brand. How your product *composes* pages is up
to you: write it down as design rules (your DESIGN.md), and everything Intent UI builds follows it.

## Write them

Markdown, in your own words. Cover what makes a page look like yours:

```markdown
## Page structure (rules)
- Every page starts with an h1 and a one-line subtitle in subtle text under it.

## Search and actions
- Lists longer than about 10 items get a search bar; the primary action sits to its right.

## Empty states
- Product empty state (nothing created yet): icon, one line, a primary action to create one.
- Feature empty state (a filter matched nothing): no icon, "No matches", a link to clear filters.
```

- **(rules)** on a heading or item: always applies, even if a user asks otherwise.
- **Everything else** is your preference; a user's explicit request can override it.
- **`<!-- comments -->`** are notes for your team. The model never sees them.
- Up to 12,000 characters, not counting comments and extra blank lines.

Rules in prose are followed, not guaranteed. Enforce what must hold elsewhere: colors and fonts
are checked on the CSS, [your components](/docs/your-components) can always be sortable or
resizable, and `catalog.only` limits which components exist.

## Add them

- **Managed API:** in the dashboard, open your project, go to the **Design** tab, and edit **Design rules**. Start from the
  template; earlier versions can be restored. Changes apply to the next generation.
- **Self-hosted:** pass them to the server.

```typescript
import design from "./DESIGN.md?raw";

const intentUI = createIntentUIHandler({ session, design });
```

## Cost

The rules go into every request that builds UI, as their own block ahead of everything specific to
the request, so they're cached with the tool definitions and shared by all your users. After the
first request they cost about a tenth of their size.
