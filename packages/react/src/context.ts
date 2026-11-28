import { createContext, useContext } from "react";
import type { HostPatch } from "../../../shared/api";
import type { PatchStatus } from "./patches";

export type IntentUIContextValue = {
  /** Where the server handler is mounted, e.g. "/intent-ui/api". */
  endpoint: string;
  /** Whether this user may change the host's pages (the provider's `canEdit`). */
  canEdit: boolean;
  /** The master switch: false shows the host's default UI with nothing from Intent UI. */
  mutationsEnabled: boolean;
  setMutationsEnabled: (enabled: boolean) => void;
  /** Opens the settings dialog (data sources, customizations), wherever the host calls it from. */
  openSettings: () => void;
  /** Opens the command menu on the current generated page (for when the shortcut is off or hidden). */
  openCommandMenu: () => void;
  /** How the current page's patches applied. */
  patchStatus: PatchStatus;
  /** Every saved customization of the host's pages. */
  patches: HostPatch[];
  /** Removes one customization (saved immediately). */
  removePatch: (id: string) => void;
  /** The page's own tools Intent UI can use (WebMCP and the provider's `tools`). */
  pageTools: Array<{ name: string; description: string; readOnly: boolean }>;
  /** What the server allows (null until known): "page" means only the page's tools, no user connections. */
  connections: "all" | "page" | null;
};

export const IntentUIContextInternal = createContext<IntentUIContextValue | null>(null);

/** Intent UI's state and actions, for host UI (a toggle in a menu, a settings button). */
export function useIntentUI(): IntentUIContextValue {
  const value = useContext(IntentUIContextInternal);
  if (!value) throw new Error("useIntentUI must be used inside <IntentUIProvider>");
  return value;
}
