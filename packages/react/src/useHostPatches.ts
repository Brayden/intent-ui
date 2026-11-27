import { useCallback, useEffect, useState } from "react";
import type { HostPatch, HostPatchesResponse } from "../../../shared/api";
import { api } from "../../../src/lib/api";
import { useToasts } from "../../../src/lib/useToasts";
import type { ErrorReporter } from "./config";

const CSS_ID = "intent-ui-host-css";

/** The stylesheet with the classes customizations use (compiled by the server). */
function setCss(css: string): void {
  const style = document.getElementById(CSS_ID) ?? Object.assign(document.createElement("style"), { id: CSS_ID });
  if (!style.isConnected) document.head.append(style);
  style.textContent = css;
}

function appendCss(css: string): void {
  if (css) setCss(`${document.getElementById(CSS_ID)?.textContent ?? ""}\n${css}`);
}

/**
 * The user's saved customizations of the host's pages: loaded once per endpoint, and saved
 * whole on every change (the server returns the CSS they need).
 */
export function useHostPatches(endpoint: string, reportError: ErrorReporter) {
  const toasts = useToasts();
  const [saved, setSaved] = useState<HostPatch[]>([]);

  useEffect(() => {
    let cancelled = false;
    api<HostPatchesResponse>("GET", "/api/host/patches")
      .then((result) => {
        if (cancelled) return;
        setCss(result.css);
        setSaved(result.patches);
      })
      // The host's own patches still apply; the host decides how to surface this.
      .catch((error: Error) => !cancelled && reportError(error, { action: "load customizations" }));
    return () => {
      cancelled = true;
    };
  }, [endpoint, reportError]);

  const persist = useCallback(
    (next: HostPatch[]) => {
      setSaved(next);
      api<HostPatchesResponse>("PUT", "/api/host/patches", { patches: next })
        .then((result) => setCss(result.css))
        .catch((error: Error) => {
          toasts.add({ title: "Couldn't save your customization", description: error.message, variant: "error" });
          reportError(error, { action: "save customizations" });
        });
    },
    [toasts, reportError],
  );

  const save = useCallback(
    (patch: HostPatch, css: string) => {
      appendCss(css);
      persist([...saved.filter((p) => p.id !== patch.id), patch]);
    },
    [saved, persist],
  );
  const remove = useCallback((id: string) => persist(saved.filter((p) => p.id !== id)), [saved, persist]);

  return { saved, save, remove };
}
