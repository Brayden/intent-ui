/*
 * The managed API: with a publishable key, the provider talks to Intent UI's hosted server instead
 * of one you run. Users are anonymous (one per browser, if the project allows it) unless your app
 * passes `getToken`, which returns a user token your backend signed with the project's secret key.
 */

/** Where the managed API lives. Override with the provider's `apiUrl` (e.g. a staging deployment). */
export const MANAGED_API_URL = "https://api.intent-ui.com";

const ANONYMOUS_PREFIX = "intent-ui:anonymous:";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";

/** The managed API's endpoint for a publishable key. */
export function managedEndpoint(publishableKey: string, apiUrl = MANAGED_API_URL): string {
  if (!publishableKey.startsWith("pk_")) throw new Error("IntentUIProvider: publishableKey must be a publishable key (pk_…). Never put a secret key in the browser.");
  return `${apiUrl.replace(/\/+$/, "")}/v1/${publishableKey}`;
}

let memoryId: string | null = null;

/** This browser's anonymous user id for a key: random, kept in localStorage (or for this page view). */
export function anonymousId(publishableKey: string): string {
  const key = ANONYMOUS_PREFIX + publishableKey;
  try {
    const stored = localStorage.getItem(key);
    if (stored) return stored;
  } catch {
    // Storage blocked: fall through to a per-page-view id.
  }
  const id = memoryId ?? Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => ALPHABET[byte % ALPHABET.length]).join("");
  memoryId = id;
  try {
    localStorage.setItem(key, id);
  } catch {
    // Keep it in memory only.
  }
  return id;
}

/** Headers that say who the user is to the managed API: their token, else their anonymous id. */
export async function managedIdentity(publishableKey: string, getToken?: () => Promise<string | null | undefined> | string | null | undefined): Promise<Record<string, string>> {
  const token = getToken ? await getToken() : null;
  return token ? { authorization: `Bearer ${token}` } : { "x-intent-ui-anonymous": anonymousId(publishableKey) };
}
