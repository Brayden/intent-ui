import { useCallback, useState } from "react";

/*
 * The host keeps a list of the user's generated views (a real product would store this per user
 * on its backend). Each one is an Intent UI document id.
 */
export type View = { id: string; title: string };

import { intentUIMode } from "./intentUI";

// Documents live on the server this mode uses, so each mode keeps its own list.
const KEY = `acme:views:${intentUIMode}`;

function load(): View[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as View[];
  } catch {
    return [];
  }
}

function save(views: View[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(views));
  } catch {
    // Not saved; the list still holds in this tab.
  }
}

/** The next free "View N" title (numbers aren't reused while a view with them exists). */
export function nextViewTitle(views: View[]): string {
  const numbers = views.map((view) => Number(/^View (\d+)$/.exec(view.title)?.[1] ?? 0));
  return `View ${Math.max(0, ...numbers) + 1}`;
}

export function useViews() {
  const [views, setViews] = useState<View[]>(load);
  const update = useCallback((change: (current: View[]) => View[]) => {
    setViews((current) => {
      const next = change(current);
      save(next);
      return next;
    });
  }, []);
  const add = useCallback((view: View) => update((current) => [...current.filter((v) => v.id !== view.id), view]), [update]);
  const remove = useCallback((id: string) => update((current) => current.filter((v) => v.id !== id)), [update]);
  return { views, add, remove };
}
