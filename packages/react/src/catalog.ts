import type { z } from "zod";
import type { CatalogConfig, ComponentTypeDefinition } from "../../../shared/catalog/configure";

/*
 * @intent-ui/react/catalog — your app's catalog, defined once and used by both halves: pass it to
 * the server handler (`catalog`) so the model can use your types, and to the provider (`catalog`)
 * so the client validates and renders them. This module has no React or runtime dependencies, so
 * a Worker can import it too.
 */

export type { CatalogConfig, ComponentTypeDefinition };

/** A component type of your own, keeping its name and props schema for typed bindings. */
export type DefinedComponentType<T extends string = string, P extends z.ZodType = z.ZodType> = ComponentTypeDefinition & { type: T; props: P };

/**
 * Defines a component type the model can use, alongside the built-in catalog:
 * - `type`: a PascalCase name, not a built-in one;
 * - `description`: one or two sentences the model reads to decide when to use it;
 * - `props`: a Zod 4 schema (validated before your component renders; `.describe()` helps the model);
 * - `action`: when it fires the node's action (omit if it never does);
 * - `children`, `parent`, `overlay`, `example`: as for built-in types.
 */
export function defineComponentType<const T extends string, P extends z.ZodType>(
  definition: Omit<ComponentTypeDefinition, "type" | "props"> & { type: T; props: P },
): DefinedComponentType<T, P> {
  return definition;
}

/** Your catalog: types you add, and optionally the only types new UI may use. */
export function defineCatalog(config: CatalogConfig): CatalogConfig {
  return config;
}
