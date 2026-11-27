import { createContext, useContext, useEffect, useLayoutEffect } from "react";
import type { NavigateOptions } from "../../../src/app/router";

/** Where Intent UI is mounted by default, on the server and in the client. */
export const DEFAULT_ENDPOINT = "/intent-ui/api";

/** Reports an error the SDK can't show in place (e.g. saved customizations failed to load). */
export type ErrorReporter = (error: Error, context: { action: string }) => void;

/** Host integration settings from the provider, for the SDK's own components. */
export type IntentUIConfig = {
  /** The host router's navigation, so links in generated pages go through it. Null: history API. */
  navigate: ((href: string, options: NavigateOptions) => void) | null;
  /** The host's route patterns, e.g. "/users/:id": customizations made on one match apply to all. */
  routes: readonly string[];
  /** Removes anything private from an element's text before it's sent to the model. */
  redact: (text: string, element: Element) => string;
  reportError: ErrorReporter;
};

export const defaultReportError: ErrorReporter = (error, { action }) => console.error(`[intent-ui] Couldn't ${action}:`, error);

export const IntentUIConfigContext = createContext<IntentUIConfig>({
  navigate: null,
  routes: [],
  redact: (text) => text,
  reportError: defaultReportError,
});

export const useIntentUIConfig = () => useContext(IntentUIConfigContext);

/** useLayoutEffect in the browser, useEffect during server rendering (where neither runs). */
export const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
