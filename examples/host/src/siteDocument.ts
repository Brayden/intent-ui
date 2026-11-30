import { useCallback, useState } from "react";
import { deleteGeneratedPage } from "../../../packages/react/src";
import { intentUIMode } from "./intentUI";

/*
 * Which generated app is this site. A real product would store it on its backend (per user, or
 * one for everyone); this example keeps it in the browser. Each mode (managed or self-hosted)
 * has its own server, so its own document.
 */

const KEY = `acme:site:${intentUIMode}`;

function load(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function store(id: string | null): void {
  try {
    if (id) localStorage.setItem(KEY, id);
    else localStorage.removeItem(KEY);
  } catch {
    // Not saved: the next visit starts a new site.
  }
}

export type SiteDocument = {
  /** The app's document id, or null before it's created. */
  id: string | null;
  /** Changes on "Start over", so the generated app remounts and creates a new one. */
  generation: number;
  created: (id: string) => void;
  /** Deletes the app and starts a blank one. */
  startOver: () => Promise<void>;
};

export function useSiteDocument(): SiteDocument {
  const [id, setId] = useState<string | null>(load);
  const [generation, setGeneration] = useState(0);
  const created = useCallback((next: string) => {
    store(next);
    setId(next);
  }, []);
  const startOver = useCallback(async () => {
    if (id) await deleteGeneratedPage(id);
    store(null);
    setId(null);
    window.history.replaceState(null, "", "/");
    setGeneration((value) => value + 1);
  }, [id]);
  return { id, generation, created, startOver };
}
