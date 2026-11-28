import { useRef, type RefObject } from "react";
import { useIsomorphicLayoutEffect } from "./config";

/*
 * Style isolation (ADR 0023). Everything Intent UI draws sits under an element with this
 * attribute (not `data-intent-ui`, which <html> carries as the on/off state): generated pages, customization blocks in the host's page, and one container at the
 * end of <body> for its menus, dialogs, tooltips and toasts. The SDK's stylesheet (reset and
 * utilities) and the site's brand tokens apply only there, so they never touch the host's page.
 */
export const INTENT_UI_ATTRIBUTE = "data-intent-ui-root";

/** Intent UI's overlay container at the end of <body>, for KumoPortalProvider. */
export function usePortalRoot(): RefObject<HTMLElement | null> {
  const root = useRef<HTMLElement | null>(null);
  useIsomorphicLayoutEffect(() => {
    const element = document.createElement("div");
    element.setAttribute(INTENT_UI_ATTRIBUTE, "");
    element.setAttribute("data-intent-ui-overlays", "");
    document.body.append(element);
    root.current = element;
    return () => {
      element.remove();
      root.current = null;
    };
  }, []);
  return root;
}

/** The page's <body>, for the host's own overlays (so they don't move into Intent UI's container). */
export function useBodyRoot(): RefObject<HTMLElement | null> {
  return useRef<HTMLElement | null>(typeof document === "undefined" ? null : document.body);
}
