/** A starting point for a project's design rules: the sections most products want to settle. */
export const DESIGN_TEMPLATE = `# Design rules
<!-- Comments like this are notes for your team; the model never sees them. -->
<!-- Mark a heading "(rules)" for things that always apply. Everything else is a preference a user can override. -->

## Voice
- Sentence case everywhere. Name the object, not the action ("Workers", not "Manage your Workers").

## Page structure (rules)
- Every page starts with an h1 and a one-line subtitle in subtle text under it.
- At most one primary action per page, on the right of the header.

## Search and actions
- Lists longer than about 10 items get a search bar; the list's primary action sits to its right.
- Bulk actions appear in the table toolbar only while rows are selected.

## Tables
- Sortable by every column with a natural order; most recent first by default.
- Row actions go in a ⋯ menu in the last column.

## Empty states
- Product empty state (nothing created yet): an icon, one line on what it is, and a primary action to create the first one.
- Feature empty state (a search or filter matched nothing): no icon, "No matches", and a link to clear the filters.
`;
