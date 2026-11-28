import { KumoPortalProvider } from "@cloudflare/kumo/utils";
import { Toasty } from "@cloudflare/kumo/components/toast";
import { TooltipProvider } from "@cloudflare/kumo/components/tooltip";
import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactElement, type ReactNode, type RefObject } from "react";
import type { NavigateOptions } from "../../../src/app/router";
import { CommandShortcutProvider, OPEN_COMMAND_MENU_EVENT, type ShortcutSetting } from "../../../src/features/command";
import { CATALOG, configureCatalog, isAvailable, type CatalogConfig } from "../../../shared/catalog";
import { ComponentBindingsProvider, DataErrorsProvider, type BindingFallback, type CatalogComponent, type CatalogComponentProps, type DataErrorSettings } from "../../../src/features/renderer";
import { configureApi } from "../../../src/lib/api";
import { ConfirmProvider } from "../../../src/lib/confirm";
import type { ComponentBindings } from "./bindings";
import { DEFAULT_ENDPOINT, defaultReportError, IntentUIConfigContext, useIsomorphicLayoutEffect, type ErrorReporter, type IntentUIConfig } from "./config";
import { IntentUIContextInternal, type IntentUIContextValue } from "./context";
import { HostEditing } from "./HostEditing";
import { IntentUISettings } from "./IntentUISettings";
import { useMutationsSwitch } from "./mutations";
import { EMPTY_STATUS, PatchLayer, type Patch, type PatchStatus } from "./patches";
import { managedEndpoint, managedIdentity } from "./managed";
import { useHostPatches } from "./useHostPatches";
import { usePageTools, type PageToolDefinition } from "./usePageTools";
import { useCapabilities } from "./useCapabilities";
import { useBodyRoot, usePortalRoot } from "./isolation";
import { isReadOnlyPageTool } from "../../../shared/api";

export type IntentUIProviderProps = {
  children: ReactNode;
  /**
   * Your project's publishable key (pk_…) from the Intent UI dashboard: use the managed API, with
   * no server of your own. Without it, the provider talks to your own server at `endpoint`.
   */
  publishableKey?: string;
  /**
   * With a publishable key: returns a user token your backend signed with the project's secret key
   * (`createUserToken` from "@intent-ui/server/token"), or null when no one is signed in. Without
   * it, each browser is an anonymous user (if the project allows it).
   */
  getToken?: () => Promise<string | null | undefined> | string | null | undefined;
  /** With a publishable key: where the managed API lives. Defaults to Intent UI's. */
  apiUrl?: string;
  /** Where your own server handler is mounted. Defaults to "/intent-ui/api" (the server's default too). */
  endpoint?: string;
  /** The fetch for API calls, e.g. `(url, init) => fetch(url, { ...init, credentials: "include" })` for a cross-origin API. */
  fetch?: typeof fetch;
  /** Headers for every API call, e.g. `async () => ({ authorization: \`Bearer ${await getToken()}\` })`. */
  headers?: HeadersInit | (() => HeadersInit | Promise<HeadersInit>);
  /**
   * Your router's navigation, so links inside generated pages go through it (e.g. React Router's
   * `navigate`, Next.js's `router.push`/`replace`). Without it, Intent UI uses the History API.
   */
  navigate?: (href: string, options: NavigateOptions) => void;
  /**
   * Your app's route patterns ("/users/:id", "/docs/*"). A change made on /users/42 is saved for
   * "/users/:id" and shows on every user's page. Paths that match none are saved exactly.
   */
  routes?: string[];
  /**
   * Whether this user may change your pages (right-click). Defaults to true. Customizations show
   * either way; when their data fails to load, only users who can edit see why (others see a plain message).
   */
  canEdit?: boolean;
  /** Whether customizations show before the user chooses (the master switch). Defaults to true. */
  defaultEnabled?: boolean;
  /**
   * Your page's own tools, run in the browser with your page's session: what generated UI may read
   * (read-only tools) and do (writes, from clicks). Same shape as WebMCP tools. See ADR 0020.
   */
  tools?: PageToolDefinition[];
  /**
   * Also use the tools the page registers with WebMCP (`document.modelContext`), where the browser
   * supports it. Defaults to true.
   */
  webMCP?: boolean;
  /** Customizations you supply (in addition to the user's saved ones). */
  patches?: Patch[];
  /**
   * Your components for catalog types, so generated UI looks like the rest of your product. Types
   * left out use the built-in Kumo implementations. See `defineBindings` and BINDINGS.md.
   */
  components?: ComponentBindings;
  /**
   * Your catalog (from `defineCatalog`): your own component types, and optionally the only types
   * new UI may use. Pass the same catalog to the server handler.
   */
  catalog?: CatalogConfig;
  /**
   * What draws a type you didn't bind: "kumo" (default, the built-in components), "none" (nothing),
   * or your own placeholder. Stack and Grid (plain flex and grid containers) keep rendering unless
   * you bind them. With "none", list the types you bind in `catalog.only` so the model only uses those.
   */
  fallback?: "kumo" | "none" | ComponentType<CatalogComponentProps<Record<string, unknown>>>;
  /**
   * The shortcut that opens the command menu on generated pages: "mod+k" (default; ⌘K / Ctrl+K),
   * any combination like "mod+shift+k" or "alt+i", or false to rely on `openCommandMenu()`.
   */
  shortcut?: ShortcutSetting;
  /**
   * Removes private data from an element's text before a right-click change sends it to the model
   * (up to 4,000 characters of the selected element). Wrap areas that must never be sent in `<Protected>`.
   */
  redact?: (text: string, element: Element) => string;
  /** Errors Intent UI can't fully show in place: saved customizations failed to load, or a page's data did (with the service's message). Defaults to console.error. */
  onError?: ErrorReporter;
};

const NO_PATCHES: Patch[] = [];
const NO_BINDINGS: ComponentBindings = {};
const NO_ROUTES: string[] = [];
/** Layout containers that render under any fallback (see the renderer). */
const STRUCTURAL_TYPES = new Set(["Stack", "Grid"]);
const keep = (text: string) => text;

/**
 * Wrap the host app (or the part that uses Intent UI) once. Provides the master switch, loads and
 * applies the user's customizations of the host's pages, enables right-click to make new ones,
 * and hosts the settings dialog.
 */
export function IntentUIProvider({ components = NO_BINDINGS, shortcut = "mod+k", catalog, fallback = "kumo", ...props }: IntentUIProviderProps): ReactElement {
  // Before anything renders: the renderer validates and draws the app's own types from it.
  // Idempotent, so re-running it for the same catalog is harmless.
  useMemo(() => configureCatalog(catalog), [catalog]);
  useUnboundWarning(components as Record<string, unknown>, fallback);
  const unbound: BindingFallback = fallback === "kumo" ? "builtin" : fallback === "none" ? "none" : (fallback as unknown as CatalogComponent);
  const overlays = usePortalRoot();
  // Toasts need Kumo's Toasty above anything that calls useToasts(). Intent UI's own overlays
  // (toasts, confirmations, settings, menus) go to its container; the host's children get <body>
  // back (see Provider), so its own Kumo overlays don't move.
  return (
    // TooltipProvider: neighbouring tooltips share their delay (hover one, the next shows at once).
    <KumoPortalProvider container={overlays}>
    <Toasty>
      <TooltipProvider>
      <ConfirmProvider>
        <CommandShortcutProvider shortcut={shortcut}>
          <ComponentBindingsProvider bindings={components as Partial<Record<string, CatalogComponent>>} fallback={unbound}>
            <Provider {...props} overlays={overlays} />
          </ComponentBindingsProvider>
        </CommandShortcutProvider>
      </ConfirmProvider>
      </TooltipProvider>
    </Toasty>
    </KumoPortalProvider>
  );
}

/** In development, lists the types new UI may use that would fall back because they have no binding. */
function useUnboundWarning(components: Record<string, unknown>, fallback: IntentUIProviderProps["fallback"]): void {
  useEffect(() => {
    if (!import.meta.env?.DEV || fallback === "kumo") return;
    const missing = Object.values(CATALOG)
      .filter((spec) => isAvailable(spec.type) && !spec.parent && !STRUCTURAL_TYPES.has(spec.type) && !components[spec.type])
      .map((spec) => spec.type);
    if (missing.length > 0) {
      console.warn(`[intent-ui] These component types have no binding, so they'd render with your fallback: ${missing.join(", ")}. Bind them, or leave them out of catalog.only.`);
    }
  }, [components, fallback]);
}

type ApiProps = Pick<IntentUIProviderProps, "publishableKey" | "getToken" | "fetch" | "headers">;

/**
 * Points every API call at the endpoint, with the host's fetch and headers, plus the user's
 * identity for the managed API (latest values, read per call).
 */
function useApiConfig(endpoint: string, props: ApiProps): void {
  const latest = useRef(props);
  latest.current = props;
  // Layout effect: runs before any child's (passive) effect makes its first API call.
  useIsomorphicLayoutEffect(() => {
    configureApi({
      base: endpoint,
      fetch: (input, init) => (latest.current.fetch ?? fetch)(input, init),
      headers: async () => {
        const { headers, publishableKey, getToken } = latest.current;
        const own = (typeof headers === "function" ? await headers() : headers) ?? {};
        return publishableKey ? { ...Object.fromEntries(new Headers(own)), ...(await managedIdentity(publishableKey, getToken)) } : own;
      },
    });
  }, [endpoint]);
}

type ProviderProps = Omit<IntentUIProviderProps, "components" | "shortcut"> & { overlays: RefObject<HTMLElement | null> };

function Provider({ children, publishableKey, getToken, apiUrl, endpoint: ownEndpoint, fetch: fetcher, headers, canEdit = true, defaultEnabled = true, patches: hostPatches = NO_PATCHES, tools, webMCP = true, overlays, ...rest }: ProviderProps) {
  const endpoint = publishableKey ? managedEndpoint(publishableKey, apiUrl) : (ownEndpoint ?? DEFAULT_ENDPOINT);
  useApiConfig(endpoint, { publishableKey, getToken, fetch: fetcher, headers });
  const { navigate = null, routes = NO_ROUTES, redact = keep, onError = defaultReportError } = rest;
  const config = useMemo<IntentUIConfig>(() => ({ navigate, routes, redact, reportError: onError, overlays }), [navigate, routes, redact, onError, overlays]);
  const body = useBodyRoot();
  const { enabled, setEnabled } = useMutationsSwitch(defaultEnabled);
  const { saved, save, remove } = useHostPatches(endpoint, onError);
  const pageTools = usePageTools(tools, webMCP, endpoint, onError);
  const capabilities = useCapabilities(endpoint);
  const [status, setStatus] = useState<PatchStatus>(EMPTY_STATUS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const all = useMemo(() => [...hostPatches, ...saved], [hostPatches, saved]);

  // Builders see why a page's data failed to load; everyone else sees a plain message (onError gets it all).
  // Through a ref, so an inline onError doesn't report the same failure on every render.
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const dataErrors = useMemo<DataErrorSettings>(
    () => ({ showDetails: canEdit, report: (input, message) => onErrorRef.current(new Error(message), { action: `load "${input}"` }) }),
    [canEdit],
  );

  const value = useMemo<IntentUIContextValue>(
    () => ({
      endpoint,
      canEdit,
      mutationsEnabled: enabled,
      setMutationsEnabled: setEnabled,
      openSettings: () => setSettingsOpen(true),
      openCommandMenu: () => window.dispatchEvent(new Event(OPEN_COMMAND_MENU_EVENT)),
      patchStatus: status,
      patches: all,
      removePatch: remove,
      pageTools: pageTools.map((tool) => ({ name: tool.name, description: tool.description, readOnly: isReadOnlyPageTool(tool) })),
      connections: capabilities?.connections ?? null,
    }),
    [endpoint, canEdit, enabled, setEnabled, status, all, remove, pageTools, capabilities],
  );

  return (
    <IntentUIConfigContext.Provider value={config}>
      <IntentUIContextInternal.Provider value={value}>
        <DataErrorsProvider value={dataErrors}>
          <KumoPortalProvider container={body}>{children}</KumoPortalProvider>
          <PatchLayer patches={all} enabled={enabled} onStatus={setStatus} />
          <HostEditing enabled={enabled && canEdit} patches={saved} onPatch={save} onRemove={remove} />
          <IntentUISettings open={settingsOpen} onOpenChange={setSettingsOpen} />
        </DataErrorsProvider>
      </IntentUIContextInternal.Provider>
    </IntentUIConfigContext.Provider>
  );
}
