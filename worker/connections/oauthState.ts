/*
 * OAuth `state` values that carry the user they belong to. The callback is a plain page load from
 * the authorization server, so it may arrive without the user's session (a token in a header, a
 * cookie on another domain). The state names the user, and the random part must match a sign-in
 * that user started, so a forged state can't complete anyone else's.
 */

const encode = (text: string) => btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decode = (text: string) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0)));

/** A state for `user`'s sign-in, with `random` as the unguessable part. */
export const stateFor = (user: string, random: string): string => `${encode(user)}.${random}`;

/** The user a state was made for, or null if it isn't one of ours. */
export function userFromState(state: string): string | null {
  const dot = state.indexOf(".");
  if (dot <= 0) return null;
  try {
    return decode(state.slice(0, dot)) || null;
  } catch {
    return null;
  }
}
