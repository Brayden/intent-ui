import { CATALOG } from "./catalog";
import type { CatalogSpec } from "./types";

/*
 * An app's own catalog (RFC 0003 §7): extra component types it defines, and which types new UI
 * may use. The server and the client each configure their copy once, with the same config, before
 * anything is generated or rendered.
 */

/** A component type an app adds to the catalog. Same shape as the built-in specs. */
export type ComponentTypeDefinition = CatalogSpec;

export type CatalogConfig = {
  /** Component types to add (names must not clash with built-in types). */
  types?: ComponentTypeDefinition[];
  /**
   * The only types new UI may use: the model sees just these, and generated output using others is
   * repaired. Your own `types` and the children these types need (DataColumn for DataTable, …)
   * are included automatically. Omit to allow every type.
   */
  only?: string[];
};

const TYPE_NAME = /^[A-Z][A-Za-z0-9]*$/;
const BUILT_IN = new Set(Object.keys(CATALOG));
let available: ReadonlySet<string> | null = null;

/** Checks a definition's name, so mistakes surface when the app starts, not when the model uses it. */
export function checkDefinition(definition: ComponentTypeDefinition): void {
  if (!TYPE_NAME.test(definition.type)) throw new Error(`Component type "${definition.type}": use a PascalCase name (letters and digits).`);
  if (BUILT_IN.has(definition.type)) throw new Error(`Component type "${definition.type}" is built in; give yours another name.`);
}

/** Children rendered by an allowed parent (e.g. DataColumn for DataTable) are allowed too. */
function withChildren(types: Set<string>): Set<string> {
  for (const spec of Object.values(CATALOG)) {
    if ([spec.parent ?? []].flat().some((parent) => types.has(parent))) types.add(spec.type);
  }
  return types;
}

/** Applies an app's catalog config. Safe to call again with the same config. */
export function configureCatalog(config: CatalogConfig = {}): void {
  for (const definition of config.types ?? []) {
    checkDefinition(definition);
    CATALOG[definition.type] = definition;
  }
  if (!config.only) {
    available = null;
    return;
  }
  const unknown = config.only.filter((type) => !CATALOG[type]);
  if (unknown.length > 0) throw new Error(`catalog.only lists unknown component types: ${unknown.join(", ")}`);
  available = withChildren(new Set([...config.only, ...(config.types ?? []).map((definition) => definition.type)]));
}

/** True if new UI may use `type` (every known type unless `only` was configured). */
export const isAvailable = (type: string): boolean => available === null || available.has(type);

/** True if `only` restricts the catalog. */
export const isRestricted = (): boolean => available !== null;
