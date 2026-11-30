/*
 * How this example reaches Intent UI. With VITE_INTENT_UI_PUBLISHABLE_KEY set (in
 * examples/host/.env.local), it uses the managed API, like a real customer would; otherwise it
 * uses the self-hosted Worker from this repo at /api (proxied to `npm run dev`).
 */

const publishableKey: string | undefined = import.meta.env.VITE_INTENT_UI_PUBLISHABLE_KEY || undefined;
const apiUrl: string | undefined = import.meta.env.VITE_INTENT_UI_API_URL || undefined;

export const intentUIMode: "managed" | "self-hosted" = publishableKey ? "managed" : "self-hosted";

/** The provider's connection props for the current mode. */
export const intentUIConnection = publishableKey ? { publishableKey, apiUrl } : { endpoint: "/api" };
