import { Empty } from "@cloudflare/kumo/components/empty";
import { Loader } from "@cloudflare/kumo/components/loader";
import { useEffect, useState, type ReactElement, type ReactNode } from "react";
import type { HostRouteResponse } from "../../../shared/api";
import { matchRoutePrefix, routePattern } from "../../../shared/route";
import { api } from "../../../src/lib/api";
import { useIntentUI } from "./context";
import { GeneratedPage } from "./GeneratedPage";

type GeneratedRouteProps = {
  /** The host's current pathname (e.g. from your router's location), so the page follows navigation. */
  path: string;
  /** Shown instead while customizations are switched off: your usual "page not found". */
  children?: ReactNode;
};

/**
 * The fallback for a path your app doesn't route: render it in your "not found" state. The path
 * gets its own generated page (blank the first time, remembered per user), so a link to a page
 * that doesn't exist yet opens one the user can build with the command menu. Sub-pages the page
 * makes live under the same path and resolve to it. With the provider's `routeParams`, the page is
 * remembered by pattern ("/:accountId/projects"), so it's the same page under every account.
 */
export function GeneratedRoute({ path, children }: GeneratedRouteProps): ReactElement {
  const { mutationsEnabled, routeParams } = useIntentUI();
  const [route, setRoute] = useState<HostRouteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const under = route ? matchRoutePrefix(route.pattern, path) : null;
  const hasPage = under !== null;

  useEffect(() => {
    if (!mutationsEnabled || hasPage) return;
    let cancelled = false;
    setError(null);
    api<HostRouteResponse>("POST", "/api/host/routes", { path, pattern: routePattern(path, routeParams) })
      .then((result) => !cancelled && setRoute(result))
      .catch((cause: Error) => !cancelled && setError(cause.message));
    return () => {
      cancelled = true;
    };
  }, [path, routeParams, mutationsEnabled, hasPage]);

  if (!mutationsEnabled) return <>{children}</>;
  if (error) return <Empty title="Couldn't open this page" description={error} />;
  if (!route || !under) {
    return (
      <div className="flex justify-center py-24">
        <Loader />
      </div>
    );
  }
  return <GeneratedPage key={route.id} basePath={under.basePath} id={route.id} title={route.title} />;
}
