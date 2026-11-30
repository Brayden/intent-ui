/*
 * Who may use the site's Cloudflare tools. They act on your Cloudflare account with your tokens,
 * so a deployed site must sit behind Cloudflare Access: Access signs every request it lets through
 * (the `Cf-Access-Jwt-Assertion` header), and this checks that signature. Local development
 * (localhost) needs nothing.
 */

export type AccessEnv = {
  /** Your Zero Trust team domain, e.g. "acme.cloudflareaccess.com". */
  ACCESS_TEAM_DOMAIN?: string;
  /** The Access application's audience tag (AUD). */
  ACCESS_AUD?: string;
};

type Jwk = JsonWebKey & { kid?: string };
type Certs = { keys: Jwk[] };

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
const CERTS_TTL_MS = 60 * 60 * 1000;
let certsCache: { url: string; at: number; certs: Certs } | null = null;

const decode = (part: string): Uint8Array => {
  const base64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
};
const decodeJson = <T>(part: string): T => JSON.parse(new TextDecoder().decode(decode(part))) as T;

async function signingKeys(teamDomain: string, fetcher: typeof fetch): Promise<Certs> {
  const url = `https://${teamDomain}/cdn-cgi/access/certs`;
  if (certsCache && certsCache.url === url && Date.now() - certsCache.at < CERTS_TTL_MS) return certsCache.certs;
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`Couldn't load Access signing keys (${response.status})`);
  const certs = (await response.json()) as Certs;
  certsCache = { url, at: Date.now(), certs };
  return certs;
}

/** Verifies an Access token: signed by your team's key, for your application, not expired. */
export async function verifyAccessToken(token: string, env: Required<AccessEnv>, fetcher: typeof fetch = fetch, now = Date.now()): Promise<boolean> {
  const [head, body, signature] = token.split(".");
  if (!head || !body || !signature) return false;
  const header = decodeJson<{ alg?: string; kid?: string }>(head);
  if (header.alg !== "RS256") return false;
  const jwk = (await signingKeys(env.ACCESS_TEAM_DOMAIN, fetcher)).keys.find((key) => key.kid === header.kid);
  if (!jwk) return false;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, decode(signature), new TextEncoder().encode(`${head}.${body}`));
  if (!valid) return false;
  const claims = decodeJson<{ aud?: string | string[]; exp?: number; iss?: string }>(body);
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  return audiences.includes(env.ACCESS_AUD) && typeof claims.exp === "number" && claims.exp * 1000 > now && claims.iss === `https://${env.ACCESS_TEAM_DOMAIN}`;
}

/** Why this request may not use the tools, or null if it may. */
export async function accessRefusal(request: Request, env: AccessEnv, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (LOCAL.has(new URL(request.url).hostname)) return null;
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return "This site uses your Cloudflare tokens, so it only works behind Cloudflare Access. Set ACCESS_TEAM_DOMAIN and ACCESS_AUD (see the README).";
  }
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return "Sign in through Cloudflare Access to use this site.";
  const ok = await verifyAccessToken(token, { ACCESS_TEAM_DOMAIN: env.ACCESS_TEAM_DOMAIN, ACCESS_AUD: env.ACCESS_AUD }, fetcher).catch(() => false);
  return ok ? null : "Your Cloudflare Access session isn't valid for this site. Reload to sign in again.";
}
