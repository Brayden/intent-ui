# Component catalog

Generated UI is built from these types, and only these: the model reads their descriptions, the
server validates every document against their props, and your app renders them (with Kumo, or your
own components through [bindings](/docs/your-components)). Every example below is live, rendered
from the same catalog the model uses.

Any prop can be bound to data instead of written inline: `{ "path": "/rows" }` reads the block's
view, and `{ "path": "$item/name" }` reads the current row inside a table or list.

## Layout

```embed
CatalogGroup:Layout
```

## Data

```embed
CatalogGroup:Data
```

## Charts

```embed
CatalogGroup:Charts
```

## Feedback

```embed
CatalogGroup:Feedback
```

## Actions and overlays

```embed
CatalogGroup:Actions and overlays
```

## Inputs

```embed
CatalogGroup:Inputs
```
