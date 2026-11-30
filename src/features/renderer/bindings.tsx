import { createContext, useContext, type ReactNode } from "react";
import type { CatalogComponent } from "./catalog/types";

/*
 * Component bindings (RFC 0003 §7.3): a host maps catalog types to its own components. A binding
 * changes how a type looks, never what it means: props are validated against the same catalog
 * spec first, and visibility, actions and right-click targeting work the same.
 */
const BindingsContext = createContext<Partial<Record<string, CatalogComponent>>>({});

/**
 * What draws a type without a binding: the built-in implementation ("builtin"), nothing ("none"),
 * or the app's own placeholder component.
 */
export type BindingFallback = "builtin" | "none" | CatalogComponent;
const FallbackContext = createContext<BindingFallback>("builtin");

type ProviderProps = { bindings: Partial<Record<string, CatalogComponent>>; fallback?: BindingFallback; children: ReactNode };

export function ComponentBindingsProvider({ bindings, fallback, children }: ProviderProps) {
  const inherited = useContext(FallbackContext);
  return (
    <FallbackContext.Provider value={fallback ?? inherited}>
      <BindingsContext.Provider value={bindings}>{children}</BindingsContext.Provider>
    </FallbackContext.Provider>
  );
}

export const useComponentBindings = () => useContext(BindingsContext);
export const useBindingFallback = () => useContext(FallbackContext);
