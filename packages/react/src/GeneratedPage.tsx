import { KumoPortalProvider } from "@cloudflare/kumo/utils";
import { Button } from "@cloudflare/kumo/components/button";
import { Empty } from "@cloudflare/kumo/components/empty";
import { Loader } from "@cloudflare/kumo/components/loader";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { AppPathsContext, type AppPaths } from "../../../src/app/paths";
import { createWorkspace, deleteWorkspace, WorkspacePage } from "../../../src/features/workspace";
import { useIntentUIConfig } from "./config";
import { useIntentUI } from "./context";
import { navigate as historyNavigate } from "../../../src/app/router";

const NO_SHELL_SERVER =
  "The Intent UI server made a plain page, not an app: it doesn't support app shells yet (ADR 0024). Update or redeploy it, then create the app again.";
const NO_SHELL_DOCUMENT =
  "This document has no app shell, so navigation can't be shared between its pages: each page builds its own. Ask for it in ⌘K, e.g. \"move the sidebar into the app shell and remove it from every page\".";

type GeneratedPageProps = {
  /**
   * The route this page is mounted at in the host, e.g. "/views/team-prs". Its sub-pages (made
   * when an intent opens a page) live under it: "/views/team-prs/<pageId>?param=…".
   */
  basePath: string;
  /** The document to show. Omit to start from scratch: a blank one is created and `onCreate` called. */
  id?: string;
  /** Called with the new document id when the page started from scratch; store it to reopen it. */
  onCreate?: (id: string) => void;
  /** Title for a new document. */
  title?: string;
  /**
   * Start a new document as a whole app (ADR 0024): its navigation, header and every other part
   * of the screen are generated too, in an app shell around its pages. Mount it at the root of
   * the host's routes (`basePath="/"`) to make the whole site editable.
   */
  app?: boolean;
  /** Shown instead while customizations are switched off (the host's default for this route). */
  children?: ReactNode;
};

const subscribe = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};

/** The sub-page and route params under `basePath` in the current URL. */
function useLocationUnder(basePath: string): { pageId?: string; params: Record<string, string> } {
  // No location while server rendering: the page renders on the client.
  const location = useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search, () => basePath);
  return useMemo(() => {
    const url = new URL(location, "http://host"); // only the path and query are read
    const rest = url.pathname.startsWith(basePath) ? url.pathname.slice(basePath.length) : "";
    const pageId = rest.split("/").filter(Boolean)[0];
    return { pageId: pageId && decodeURIComponent(pageId), params: Object.fromEntries(url.searchParams) };
  }, [location, basePath]);
}

/**
 * A fully generated page inside the host's app: drop it into a route (or as a child of one). It
 * brings the whole Intent UI experience scoped to that route: ⌘K to describe and build, right-click
 * to change, intents that generate on first click, and pages of its own under `basePath`.
 */
export function GeneratedPage({ basePath, id, onCreate, title = "Untitled page", app = false, children }: GeneratedPageProps): ReactElement {
  const { mutationsEnabled, setMutationsEnabled } = useIntentUI();
  const { navigate, overlays, reportError } = useIntentUIConfig();
  const base = basePath.replace(/\/+$/, "");
  const { pageId, params } = useLocationUnder(base);
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const creating = useRef(false);
  const documentId = id ?? createdId;

  // Starting from scratch: create once (StrictMode runs effects twice in development).
  useEffect(() => {
    if (id || createdId || creating.current || !mutationsEnabled) return;
    creating.current = true;
    createWorkspace({ title, app })
      .then(({ id: created, app: isApp }) => {
        if (app && !isApp) reportError(new Error(NO_SHELL_SERVER), { action: "create an app" });
        setCreatedId(created);
        onCreate?.(created);
      })
      .catch((cause: Error) => setError(cause.message));
  }, [id, createdId, mutationsEnabled, title, app, onCreate, reportError]);

  // An app document without a shell (made as a plain page, or by an older server) has no shared
  // navigation: each page builds its own. Say so, rather than let pages drift apart silently.
  const onLoad = useCallback(
    (stored: { spec: { shell?: string } }) => {
      if (app && stored.spec.shell === undefined) reportError(new Error(NO_SHELL_DOCUMENT), { action: "open this app" });
    },
    [app, reportError],
  );

  const paths = useMemo<AppPaths>(
    () => ({
      page: (_workspaceId, target, values = {}) => {
        const query = new URLSearchParams(values).toString();
        return `${base}/${encodeURIComponent(target)}${query ? `?${query}` : ""}`;
      },
      home: null,
      navigate: navigate ? (href, options = {}) => navigate(href, options) : historyNavigate,
    }),
    [base, navigate],
  );

  if (!mutationsEnabled) {
    return (
      <>
        {children ?? (
          <div className="px-4 py-24">
            <Empty
              title="Customizations are off"
              description="This page was generated with Intent UI. Turn customizations back on to see it."
              contents={<Button onClick={() => setMutationsEnabled(true)}>Turn on</Button>}
            />
          </div>
        )}
      </>
    );
  }
  if (error) return <Empty title="Couldn't create this page" description={error} />;
  if (!documentId) {
    return (
      <div className="flex justify-center py-24">
        <Loader />
      </div>
    );
  }
  return (
    <AppPathsContext.Provider value={paths}>
      {/* Generated pages have their own right-click editing; host editing skips this region. */}
      <div data-iui-region="generated-page" data-intent-ui-root="" style={{ display: "contents" }}>
        {/* Its overlays go to Intent UI's container, not the host's (see isolation.ts). */}
        {overlays ? (
          <KumoPortalProvider container={overlays}>
            <WorkspacePage key={documentId} id={documentId} pageId={pageId} params={params} onLoad={onLoad} />
          </KumoPortalProvider>
        ) : (
          <WorkspacePage key={documentId} id={documentId} pageId={pageId} params={params} onLoad={onLoad} />
        )}
      </div>
    </AppPathsContext.Provider>
  );
}

/**
 * Deletes a generated page's document (the `id` from `onCreate`) and everything built in it, for
 * the current user. Remove it from your own list of pages too. Already deleted counts as done.
 */
export async function deleteGeneratedPage(id: string): Promise<void> {
  try {
    await deleteWorkspace(id);
  } catch (error) {
    if ((error as { status?: number }).status !== 404) throw error;
  }
}
