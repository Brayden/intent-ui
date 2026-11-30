import { createElement, type ComponentType } from "react";
import type { z } from "zod";
import type { DefinedComponentType } from "./catalog";
import { CATALOG, type CatalogProps, type CatalogType } from "../../../shared/catalog";
import { catalogEntry, type CatalogComponent, type CatalogComponentProps } from "../../../src/features/renderer";

/**
 * What a binding for catalog type K receives:
 * - `props`: the type's props, validated against the catalog and with `{ path }` bindings resolved
 *   (see `CatalogProps` or docs/spec/catalogs/kumo-2.19.json for each type's contract).
 * - `childNodes`: its children as data (e.g. a DataTable's DataColumns), and `renderNode(id, scope)`
 *   to render any child node.
 * - `fireAction()`: runs the node's action (e.g. a Button's click), as the catalog describes.
 * - `node`, `nodeId`, `scope`: the raw node and its data scope, for advanced cases.
 */
export type BindingProps<K extends CatalogType> = CatalogComponentProps<CatalogProps[K]>;

/** Host components for catalog types. Any type left out uses the built-in Kumo implementation. */
export type ComponentBindings = { [K in CatalogType]?: ComponentType<BindingProps<K>> };

/** Children rendered by their parent (DataColumn, MenuItem, TabPanel, …): bind the parent instead. */
const RENDERED_BY_PARENT = new Set(Object.values(CATALOG).flatMap((spec) => (spec.parent ? [spec.type] : [])));

/** Identity helper that type-checks a bindings object. Warns (in development) about bindings that won't apply. */
export function defineBindings(bindings: ComponentBindings): ComponentBindings {
  if (import.meta.env?.DEV) {
    for (const type of Object.keys(bindings)) {
      if (RENDERED_BY_PARENT.has(type)) console.warn(`[intent-ui] "${type}" is rendered by its parent; bind the parent type instead (read children from childNodes).`);
    }
  }
  return bindings;
}

/**
 * The binding for one of your own component types (see `defineComponentType`), with its props
 * typed from the schema. Spread it into `defineBindings({ ... })`.
 */
export function bindComponent<T extends string, P extends z.ZodType>(
  definition: DefinedComponentType<T, P>,
  component: ComponentType<CatalogComponentProps<z.output<P>>>,
): Record<T, CatalogComponent> {
  return { [definition.type]: component as unknown as CatalogComponent } as Record<T, CatalogComponent>;
}

/**
 * The built-in Kumo implementation of a catalog type, to wrap or extend in a binding instead of
 * rebuilding it, e.g. a DataTable inside your card:
 *
 * ```tsx
 * const KumoDataTable = builtinComponent("DataTable");
 * defineBindings({ DataTable: (binding) => <LayerCard className="p-0"><KumoDataTable {...binding} /></LayerCard> });
 * ```
 */
export function builtinComponent<K extends CatalogType>(type: K): ComponentType<BindingProps<K>> {
  const Builtin = (props: BindingProps<K>) => {
    const component = catalogEntry(type)?.component;
    return component ? createElement(component as unknown as ComponentType<BindingProps<K>>, props) : null;
  };
  Builtin.displayName = `Builtin(${type})`;
  return Builtin;
}
