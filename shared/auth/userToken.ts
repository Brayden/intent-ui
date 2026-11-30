/*
 * User tokens for the managed API: a short-lived JWT (HS256) your backend signs with your project's
 * secret key to say who's signed in. The browser passes it with each request; only someone with the
 * secret can make one, so a user can't be impersonated even by a client that fakes its Origin.
 * Uses Web Crypto only, so it runs in Workers, Node 18+, Deno and Bun.
 */

const encoder = new TextEncoder();

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromBase64url = (text: string) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0));
const encodeJson = (value: unknown) => base64url(encoder.encode(JSON.stringify(value)));

const hmacKey = (secret: string, usage: "sign" | "verify") =>
  crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [usage]);

export type UserTokenOptions = {
  /** Your project's secret key (sk_…). Keep it on your server. */
  secretKey: string;
  /** Your id for the signed-in user. Their pages and changes are stored under it. */
  userId: string;
  /** Seconds until it expires. Default 15 minutes; fetch a new one with `getToken`. */
  expiresIn?: number;
};

/** Signs a user token. Call it on your server and return the result to `getToken`. */
export async function createUserToken({ secretKey, userId, expiresIn = 900 }: UserTokenOptions): Promise<string> {
  if (!secretKey.startsWith("sk_")) throw new Error("createUserToken: pass your project's secret key (sk_…), not a publishable key.");
  if (!userId) throw new Error("createUserToken: userId is required.");
  const now = Math.floor(Date.now() / 1000);
  const body = `${encodeJson({ alg: "HS256", typ: "JWT" })}.${encodeJson({ sub: userId, iat: now, exp: now + expiresIn })}`;
  const signature = await crypto.subtle.sign("HMAC", await hmacKey(secretKey, "sign"), encoder.encode(body));
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

/** The user a token was signed for, or null if it's malformed, expired or signed with another key. */
export async function verifyUserToken(token: string, secretKey: string, now = Date.now()): Promise<{ userId: string } | null> {
  const [header, payload, signature] = token.split(".");
  if (!header || !payload || !signature) return null;
  try {
    const valid = await crypto.subtle.verify("HMAC", await hmacKey(secretKey, "verify"), fromBase64url(signature), encoder.encode(`${header}.${payload}`));
    if (!valid) return null;
    const { alg } = JSON.parse(new TextDecoder().decode(fromBase64url(header))) as { alg?: string };
    const claims = JSON.parse(new TextDecoder().decode(fromBase64url(payload))) as { sub?: unknown; exp?: unknown };
    if (alg !== "HS256" || typeof claims.sub !== "string" || !claims.sub || typeof claims.exp !== "number") return null;
    return claims.exp * 1000 > now ? { userId: claims.sub } : null;
  } catch {
    return null;
  }
}
