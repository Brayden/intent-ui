/** Validation for what the dashboard accepts, and the error type it reports with. */

/** An error with a status and a message safe to show in the dashboard. */
export class CloudError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Normalizes an allowed origin: https, or http on localhost; no path. Throws for anything else. */
export function normalizeOrigin(input: string): string {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new CloudError(400, `"${input}" isn't a URL. Use an origin like https://app.example.com`);
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) throw new CloudError(400, `"${input}": use https (http only for localhost)`);
  return url.origin;
}

const MODEL_NAME = /^[a-z0-9][a-z0-9.:-]{2,80}$/;
const MAX_DAILY_LIMIT = 100_000;

/** A model id, or null for the default. */
export function checkModel(model: string | null): string | null {
  const trimmed = model?.trim() ?? "";
  if (!trimmed) return null;
  if (!MODEL_NAME.test(trimmed)) throw new CloudError(400, `"${trimmed}" isn't a model id, e.g. claude-opus-5-5`);
  return trimmed;
}

export function checkLimit(limit: number): number {
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_DAILY_LIMIT) throw new CloudError(400, `The daily limit must be a whole number from 1 to ${MAX_DAILY_LIMIT.toLocaleString("en-US")}`);
  return limit;
}
