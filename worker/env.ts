import type { Connection } from "./connections/types";
import type { GenerationContext, ModelUsage } from "./generation";
import type { ConnectionsStore } from "./store/ConnectionsStore";
import type { WorkspaceDirectory } from "./store/WorkspaceDirectory";
import type { WorkspaceStore } from "./store/WorkspaceStore";

/**
 * Cloudflare bindings and secrets Intent UI needs (local values come from `.dev.vars`). A host
 * adds these to its own Worker: the three Durable Object classes plus the API key.
 */
export interface Bindings {
  ANTHROPIC_API_KEY?: string;
  /** Defaults to `claude-opus-5-5`. */
  ANTHROPIC_MODEL?: string;
  /** One Durable Object per workspace (ADR 0008). */
  WORKSPACES: DurableObjectNamespace<WorkspaceStore>;
  /** One per user: the workspaces they own. */
  DIRECTORY: DurableObjectNamespace<WorkspaceDirectory>;
  /** One per user: their data connections (ADR 0014). */
  CONNECTIONS: DurableObjectNamespace<ConnectionsStore>;
}

/** What every route sees: the bindings plus this request's context from the server handler. */
export interface Env extends Bindings {
  /** Who's asking (from the host's session); scopes workspaces, connections and customizations. */
  user: string;
  /** Tools the host provides from its own API, alongside the user's connections. */
  hostTools: Connection[];
  /** Where the handler is mounted, e.g. "/api" or "/intent-ui/api". */
  basePath: string;
  /** Include the demo HR data source (the standalone app's example; off for hosts). */
  demoData: boolean;
  /** The standalone app's single user keeps the directory it has always used. */
  legacyDirectory: boolean;
  /** Front-end origins other than the Worker's (the handler's `allowedOrigins`). */
  allowedOrigins: readonly string[];
  /** Aborted when the client goes away (or the request is cancelled); model calls stop with it. */
  signal: AbortSignal;
  /** Stops this request's remaining work, e.g. when a stream's client disconnects. */
  cancel: () => void;
  /** Set when this request runs the model (see generation.ts). */
  generation: GenerationContext | null;
  /** Reports each model call's usage to the host (its `onUsage` option). */
  reportUsage: (usage: ModelUsage) => void;
  /** "page": only the page's and the host's own tools; no user connections, web or research (ADR 0020). */
  connectionsPolicy: "all" | "page";
  /** The tab's page session (its tools run in that tab), from the request header; null without one. */
  pageSession: string | null;
  /** The product's design rules (the handler's `design`), for every generation (ADR 0022). */
  design: string | null;
  /** Kumo tokens mapped to the host's CSS variables (the handler's `brandTokens`, ADR 0023). */
  brandTokens: Record<string, string>;
}
