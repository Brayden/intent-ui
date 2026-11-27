import { Badge, Collapsible } from "@cloudflare/kumo";
import { CodeBlock } from "@cloudflare/kumo/components/code";
import { useState } from "react";
import catalogJson from "../../../docs/spec/catalogs/kumo-2.17.json";
import { CATALOG, type CatalogSpec } from "../../../shared/catalog";
import { CATALOG_GROUPS, CatalogExample } from "../../../src/features/catalog";
import { LazyMount } from "./LazyMount";

/*
 * The component reference, generated from the catalog itself: each type's description, a live
 * example (the same block the model could write), its props, and the example's JSON.
 */

type JsonSchema = {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  description?: string;
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
};
type PublishedCatalog = { components: Record<string, { props: JsonSchema }> };
const PUBLISHED = (catalogJson as unknown as PublishedCatalog).components;

/** A short type label for a JSON Schema: enums as their values, unions joined, unknown as "any". */
function typeLabel(schema: JsonSchema | undefined): string {
  if (!schema) return "any";
  if (schema.enum) return schema.enum.map((value) => JSON.stringify(value)).join(" | ");
  if (schema.const !== undefined) return JSON.stringify(schema.const);
  if (schema.anyOf) return [...new Set(schema.anyOf.map(typeLabel))].join(" | ");
  if (schema.type === "array") return `${typeLabel(schema.items)}[]`;
  if (Array.isArray(schema.type)) return schema.type.join(" | ");
  return schema.type ?? "any";
}

function PropsTable({ type }: { type: string }) {
  const schema = PUBLISHED[type]?.props;
  const entries = Object.entries(schema?.properties ?? {});
  if (entries.length === 0) return <p className="text-sm text-kumo-subtle">No props.</p>;
  const required = new Set(schema?.required ?? []);
  return (
    <div className="overflow-x-auto rounded-md border border-kumo-fill">
      <table className="w-full text-left text-sm">
        <thead className="bg-kumo-tint text-xs text-kumo-subtle">
          <tr>
            <th className="px-3 py-2 font-medium">Prop</th>
            <th className="px-3 py-2 font-medium">Type</th>
            <th className="px-3 py-2 font-medium">Default</th>
          </tr>
        </thead>
        <tbody>
          {entries.map(([name, prop]) => (
            <tr key={name} className="border-t border-kumo-hairline align-top">
              <td className="px-3 py-2">
                <code className="font-mono text-[0.85em] text-kumo-strong">{name}</code>
                {required.has(name) && <span className="ml-1 text-xs text-kumo-danger" title="Required">*</span>}
                {prop.description && <p className="mt-1 text-xs leading-5 text-kumo-subtle">{prop.description}</p>}
              </td>
              <td className="max-w-64 px-3 py-2 font-mono text-xs break-words text-kumo-default">{typeLabel(prop)}</td>
              <td className="px-3 py-2 font-mono text-xs text-kumo-subtle">{prop.default === undefined ? "—" : JSON.stringify(prop.default)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ComponentEntry({ spec }: { spec: CatalogSpec }) {
  const [open, setOpen] = useState(false);
  const children = typeof spec.children === "object" ? [spec.children.only] : [];
  return (
    <section id={spec.type} className="flex min-w-0 scroll-mt-24 flex-col gap-4 py-8 first:pt-4">
      <div className="flex flex-wrap items-baseline gap-2">
        <h3 className="m-0 font-mono text-lg font-semibold text-kumo-strong">{spec.type}</h3>
        {children.map((type) => (
          <Badge key={type} variant="secondary">
            {type}
          </Badge>
        ))}
        {spec.action && <Badge variant="outline">fires actions</Badge>}
      </div>
      <p className="m-0 text-[0.95rem] text-kumo-subtle">{spec.description}</p>
      {spec.example && (
        <div className="min-w-0 rounded-lg border border-dashed border-kumo-line bg-kumo-canvas p-4">
          <LazyMount>
            <CatalogExample spec={spec} />
          </LazyMount>
        </div>
      )}
      <PropsTable type={spec.type} />
      {spec.example && (
        <Collapsible.Root open={open} onOpenChange={setOpen}>
          <Collapsible.DefaultTrigger>Example JSON</Collapsible.DefaultTrigger>
          <Collapsible.DefaultPanel>
            <CodeBlock lang="jsonc" code={JSON.stringify({ root: spec.example.root, nodes: spec.example.nodes, ...(spec.example.data ? { data: spec.example.data } : {}) }, null, 2)} />
          </Collapsible.DefaultPanel>
        </Collapsible.Root>
      )}
    </section>
  );
}

/** Every catalog type in one of the gallery's groups ("Layout", "Data", …). */
export function CatalogGroup({ title }: { title: string }) {
  const group = CATALOG_GROUPS.find((candidate) => candidate.title === title);
  if (!group) return <p className="text-kumo-danger">No catalog group “{title}”</p>;
  return (
    <div className="flex flex-col">
      <p className="m-0 text-kumo-subtle">{group.description}</p>
      <div className="divide-y divide-kumo-hairline">
        {group.types.map((type) => {
          const spec = CATALOG[type];
          return spec ? <ComponentEntry key={type} spec={spec} /> : null;
        })}
      </div>
    </div>
  );
}
