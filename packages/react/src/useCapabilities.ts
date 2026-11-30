import { useEffect, useState } from "react";
import type { CapabilitiesResponse } from "../../../shared/api";
import { brandTokensCss } from "../../../shared/theme";
import { api } from "../../../src/lib/api";

const STYLE_ID = "intent-ui-brand";
const cacheKey = (endpoint: string) => `intent-ui:capabilities:${endpoint}`;

function cached(endpoint: string): CapabilitiesResponse | null {
  try {
    const value = localStorage.getItem(cacheKey(endpoint));
    return value ? (JSON.parse(value) as CapabilitiesResponse) : null;
  } catch {
    return null;
  }
}

/** Applies brand tokens to Intent UI's elements (`[data-intent-ui-root]`) with one style tag. */
function applyBrand(tokens: Record<string, string>): void {
  if (typeof document === "undefined") return;
  const css = brandTokensCss(tokens);
  const style = document.getElementById(STYLE_ID) ?? Object.assign(document.createElement("style"), { id: STYLE_ID });
  if (style.textContent !== css) style.textContent = css;
  if (!style.isConnected) document.head.append(style);
}

/**
 * What the server lets this client offer (connections policy) and the site's brand tokens
 * (ADR 0023). The last answer is kept per endpoint, so the brand applies before the request returns.
 */
export function useCapabilities(endpoint: string): CapabilitiesResponse | null {
  const [capabilities, setCapabilities] = useState<CapabilitiesResponse | null>(() => (typeof window === "undefined" ? null : cached(endpoint)));

  useEffect(() => {
    const known = cached(endpoint);
    if (known) {
      setCapabilities(known);
      applyBrand(known.brandTokens ?? {});
    }
    let cancelled = false;
    api<CapabilitiesResponse>("GET", "/api/capabilities")
      .then((next) => {
        if (cancelled) return;
        setCapabilities(next);
        applyBrand(next.brandTokens ?? {});
        try {
          localStorage.setItem(cacheKey(endpoint), JSON.stringify(next));
        } catch {
          // Not cached; it's fetched again next time.
        }
      })
      .catch(() => !cancelled && setCapabilities((current) => current ?? { connections: "all", brandTokens: {} }));
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  return capabilities;
}
