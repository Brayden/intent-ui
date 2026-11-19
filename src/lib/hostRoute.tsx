import { createContext, useContext } from "react";
import type { RouteValues } from "../../shared/spec";

/*
 * The host app's route params (e.g. the account in its URL), when Intent UI is embedded: the SDK
 * provides them around generated pages. Data reads them as `$route.<name>`, under the page's own
 * params, and reloads when they change. Empty in the standalone app.
 */
const HostRouteContext = createContext<RouteValues>({});

export const HostRouteProvider = HostRouteContext.Provider;

export const useHostRoute = (): RouteValues => useContext(HostRouteContext);
