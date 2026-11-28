# Your components

Generated UI is described with catalog types (`Text`, `Badge`, `Button`, `DataTable`, `Dialog`, …),
never with a specific component library. A **binding** tells Intent UI which of your components to
draw a type with. Types you don't bind use the built-in Kumo implementations, so you can bind as
few or as many as you like.

## The short version

```tsx
import { defineBindings, formatValue, IntentUIProvider } from "@intent-ui/react";
import { Pill, Btn } from "@acme/design-system";

const bindings = defineBindings({
  Badge: ({ props }) => <Pill tone={props.variant}>{formatValue(props.text)}</Pill>,
  Button: ({ props, fireAction }) => (
    <Btn kind={props.variant} onClick={() => void fireAction()}>
      {props.label}
    </Btn>
  ),
});

<IntentUIProvider components={bindings}>…</IntentUIProvider>
```

Everything Intent UI generates, on generated pages and in customizations of your own pages, now
uses `Pill` and `Btn`. The model writes the same documents either way: bindings only change how
they're drawn, which is what lets one generated page render in any product.

## What a binding receives

| Prop | What it is |
|---|---|
| `props` | The type's props, validated and with data bindings resolved (e.g. `props.rows` is the actual array). |
| `fireAction(item?)` | Runs the node's action (a click, a row click). Pass the row for actions on an item. |
| `childNodes` | The node's children as data: `{ id, type, props, children }`, e.g. a table's columns. |
| `renderNode(id, scope)` | Renders any child node with Intent UI's renderer (and your other bindings). |
| `node`, `nodeId`, `scope` | The raw node and its data scope, for advanced cases. |

Every type's props are typed (`CatalogProps`), so your editor completes both the type names and
each binding's props. The [Component catalog](/docs/components) lists them all, with live examples.

## Keep each type's meaning

Map what your component can show; props you ignore just don't appear. But keep the meaning: a
`Button` must call `fireAction()` when clicked, a `Dialog` must close when dismissed. Validation,
visibility, right-click editing and permissions all happen before your component is called, so
you don't reimplement any of that.

## Types drawn by their parent

Some children are drawn by their parent: `DataColumn` (in `DataTable`), `MenuItem` (in
`ActionMenu`), `DialogAction` (in `Dialog`), `TabPanel` (in `Tabs`) and others. Bind the parent and
read its children from `childNodes`. `defineBindings` warns in development if you bind one of
those directly.

A table binding, with custom cell templates (a column with `children` is rendered once per row,
with the row as `$item`):

```tsx
DataTable: ({ props, node, childNodes, renderNode, scope, fireAction }) => {
  const columns = childNodes.filter((child) => child.type === "DataColumn");
  return (
    <AcmeTable>
      <thead>
        <tr>{columns.map((column) => <th key={column.id}>{String(column.props.header ?? "")}</th>)}</tr>
      </thead>
      <tbody>
        {(props.rows ?? []).map((row) => (
          <tr key={String(row[props.rowKey])} onClick={node.action ? () => void fireAction(row) : undefined}>
            {columns.map((column) => (
              <td key={column.id}>
                {column.children.length > 0
                  ? column.children.map((id) => renderNode(id, { ...scope, item: row }))
                  : formatValue(row[String(column.props.field)])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </AcmeTable>
  );
},
```


To restyle around a component without rebuilding it, wrap the built-in one. It keeps everything
it does (for a table: row selection, clickable rows, formats, loading and empty states):

```tsx
import { LayerCard } from "@cloudflare/kumo";
import { builtinComponent, defineBindings } from "@intent-ui/react";

const KumoDataTable = builtinComponent("DataTable");

const bindings = defineBindings({
  DataTable: (binding) => (
    <LayerCard className="overflow-hidden p-0">
      <KumoDataTable {...binding} />
    </LayerCard>
  ),
});
```

## Add your own component types

The catalog isn't fixed. Define a type the model can use, with a name, a description it reads to
decide when to use it, and a Zod schema for its props. Do it once, in a file both halves import:

```tsx
// intent-ui-catalog.ts — imported by your Worker and your app
import { defineCatalog, defineComponentType } from "@intent-ui/react/catalog";
import { z } from "zod";

export const ResourceCard = defineComponentType({
  type: "ResourceCard",
  description: "One cloud resource: its name, health and region. Use for lists of resources.",
  props: z.object({
    name: z.string(),
    status: z.enum(["healthy", "degraded", "down"]),
    region: z.string().optional().describe("Where it runs, e.g. us-east"),
  }),
  action: "fired when the card is clicked",
});

export const catalog = defineCatalog({ types: [ResourceCard] });
```

`@intent-ui/react/catalog` has no React in it, so the Worker can import it (it's also exported from
`@intent-ui/server`). Give the catalog to both halves:

```typescript
// worker.ts: the model sees ResourceCard, and generated UI using it is validated
createIntentUIHandler({ session, catalog });
```

```tsx
// app: the client validates it too, and you draw it
import { bindComponent, defineBindings, formatValue } from "@intent-ui/react";
import { catalog, ResourceCard } from "./intent-ui-catalog";

const components = defineBindings({
  Badge: ({ props }) => <Pill>{formatValue(props.text)}</Pill>,
  ...bindComponent(ResourceCard, ({ props, fireAction }) => (
    <AcmeResourceCard
      name={props.name}
      status={props.status}
      region={props.region}
      onClick={() => void fireAction()}
    />
  )),
});

<IntentUIProvider catalog={catalog} components={components}>
```

`bindComponent` types your component's props from the schema (`props.status` is
`"healthy" | "degraded" | "down"`). The definition takes the same fields as built-in types:

| Field | |
|---|---|
| `type` | A PascalCase name that isn't a built-in type. |
| `description` | One or two sentences: what it shows and when to use it. The model reads this. |
| `props` | A Zod 4 schema. Props are validated before your component renders; `.describe()` on a field helps the model. Any prop can be bound to data. |
| `action` | When it fires the node's action (e.g. "on click"). Omit if it never does. |
| `children` | `"none"` (default), `"any"`, or `{ only: "SomeType" }`. Render them with `renderNode`. |
| `parent`, `overlay`, `example` | As for built-in types: a required parent, whether it can be a dialog's root, and an example block. |

Your types have no built-in look, so always bind them: a type without a component shows an error
in its place.

## Use only your components

To have generated UI drawn only by your design system, with no Kumo, do two things:

1. **Tell the model which types it may use**, with `only` in the catalog. It's given just those
   (plus your own types, and the children they need, like `DataColumn` for `DataTable`), and
   anything else it writes is sent back for repair:

   ```typescript
   export const catalog = defineCatalog({
     types: [ResourceCard],
     only: [
       "Text", "Stack", "Grid", "Button", "Badge",
       "Stat", "DataTable", "Dialog", "RecordForm",
     ],
   });
   ```

2. **Turn off the fallback** in the provider, and bind every type in `only`:

   ```tsx
   <IntentUIProvider
     catalog={catalog}
     components={components}
     fallback="none"
   >
   ```

`fallback` decides what draws a type you didn't bind: `"kumo"` (the default), `"none"` (nothing),
or your own component, e.g. a neutral placeholder. `Stack` and `Grid` are plain flex and grid
containers, so they keep rendering unless you bind them. In development, the provider warns about
any type in `only` that would fall back.

> [!NOTE]
> Documents generated before you set `only` keep the types they use: they still render (with your
> fallback) and still save. Changes to them use only the available types.

Intent UI's own interface (the right-click prompt, the command menu, the settings dialog) still
uses Kumo, styled by `styles.css`. It follows your theme's colors through Kumo's tokens, e.g.
`--color-kumo-brand`; see [A whole component library](#a-whole-component-library).

## A whole component library

Bindings scale up to a full design system. The Intent UI repo's demo app ships a Material UI pack
that binds 17 types (text, badges, buttons, stats, alerts, inputs, tabs, tables, menus, cards and
charts), with a switch that renders the same generated page in Kumo or MUI. Two things make a pack
feel native:

- **Load it lazily.** Import the pack (and its theme) only when it's used, so apps that don't use
  it never download it.
- **Bridge the tokens.** Types you don't bind still render with Kumo. Point Kumo's CSS variables at
  your theme's (e.g. `--color-kumo-base: var(--mui-palette-background-paper)`) and the two blend,
  in light and dark.

## Styles

`@intent-ui/react/styles.css` contains Kumo's tokens and every utility class the SDK uses, with no
CSS reset, so it won't restyle your app. If your app already uses Tailwind and Kumo, you can skip
it and add the package to your Tailwind sources instead.

