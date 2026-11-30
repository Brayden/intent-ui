import { useEffect, useState } from "react";

/** Client-side navigation without a full reload. A `#hash` is scrolled to by the page once it renders. */
export function navigate(path: string): void {
  const url = new URL(path, window.location.href);
  const target = url.pathname + url.search + url.hash;
  if (target === window.location.pathname + window.location.search + window.location.hash) return;
  window.history.pushState(null, "", target);
  window.dispatchEvent(new PopStateEvent("popstate"));
  if (!url.hash) window.scrollTo(0, 0);
}

/** The current pathname, kept in sync with back/forward and `navigate`. */
export function usePathname(): string {
  const [pathname, setPathname] = useState(window.location.pathname);
  useEffect(() => {
    const update = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return pathname;
}

/** Click handler for in-app links: plain left clicks navigate; modified clicks keep browser behavior. */
export function onInternalClick(event: React.MouseEvent<HTMLAnchorElement>): void {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate(event.currentTarget.getAttribute("href") ?? "/");
}
