import type { Embeds } from "../markdown/Markdown";
import { ArchitectureDiagram } from "./ArchitectureDiagram";
import { CatalogGroup } from "./CatalogReference";

/** Live content docs pages can place with ```embed blocks. */
export const DOCS_EMBEDS: Embeds = {
  ArchitectureDiagram: () => <ArchitectureDiagram />,
  CatalogGroup: (title) => <CatalogGroup title={title ?? ""} />,
};
