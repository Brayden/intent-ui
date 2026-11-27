import { actionMenuSpec, menuItemSpec } from "./actionMenu";
import { dataColumnSpec, dataTableSpec } from "./dataTable";
import { dialogActionSpec, dialogSpec } from "./dialog";
import { keyValueListSpec } from "./keyValueList";
import { blockSourcesSpec, blockUpdatedSpec } from "./blockChrome";
import { checkboxSpec, popoverSpec, stackSpec, textInputSpec } from "./layout";
import { badgeSpec, buttonSpec, textSpec } from "./primitives";
import { recordFormSpec } from "./recordForm";
import { statSpec } from "./stat";
import type { CatalogSpec } from "./types";
import { LEGACY_EXAMPLES } from "./examples";
import { chartSpecs } from "./kumo/charts";
import { displaySpecs } from "./kumo/display";
import { inputSpecs } from "./kumo/inputs";
import { layoutSpecs } from "./kumo/layout";

const specs: CatalogSpec[] = [
  textSpec, badgeSpec, buttonSpec,
  dataTableSpec, dataColumnSpec, statSpec,
  actionMenuSpec, menuItemSpec,
  dialogSpec, dialogActionSpec, recordFormSpec, keyValueListSpec,
  stackSpec, checkboxSpec, popoverSpec, textInputSpec,
  blockUpdatedSpec, blockSourcesSpec,
  ...layoutSpecs, ...displaySpecs, ...inputSpecs, ...chartSpecs,
].map((spec) => (spec.example || !LEGACY_EXAMPLES[spec.type] ? spec : { ...spec, example: LEGACY_EXAMPLES[spec.type] }));

/** Every component type a spec may use, keyed by type. Shared by validator, prompt, renderer. */
export const CATALOG: Record<string, CatalogSpec> = Object.fromEntries(specs.map((spec) => [spec.type, spec]));
