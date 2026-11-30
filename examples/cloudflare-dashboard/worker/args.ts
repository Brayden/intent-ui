/*
 * How a page's call becomes Cloudflare's: the site's account filled in, and the page's values
 * (form fields, the clicked item, route values) handed to the code as data, never spliced into it.
 */

/** Told to the model in the code tools' descriptions. */
export const INPUT_GUIDE =
  "Values from the page (a form's fields, the clicked item, route values) go next to \"code\" as extra arguments with any names (e.g. { \"code\": \"async (input) => …\", \"name\": …, \"location\": … }); your code gets them as its parameter: write async (input) => { … input.name … }. Never put page values into the code text.";

/** Upstream's schema, opened to the extra arguments that become the code's input. */
export function acceptsInput(schema: Record<string, unknown>): Record<string, unknown> {
  return { ...schema, additionalProperties: true };
}

/**
 * The arguments Cloudflare's `execute` gets: every argument except `code` (and `account_id`) is
 * passed to the code as its parameter, as a JSON literal. JSON is a subset of JavaScript and holds
 * only data, so a value can't change what the code does (unlike building the code from strings).
 */
export function withInput(args: Record<string, unknown>): Record<string, unknown> {
  const { code, account_id, ...input } = args;
  if (typeof code !== "string" || Object.keys(input).length === 0) return args;
  return {
    ...(account_id === undefined ? {} : { account_id }),
    code: `async () => (${code})(${JSON.stringify(input)})`,
  };
}

/**
 * The call's arguments with this site's account filled in. Cloudflare's tools take an `account_id`
 * when the token can see more than one account, and fail without one; the model shouldn't have
 * to guess it, so the configured account is the default and the model can still pass another
 * (e.g. the account the header's account switcher picked).
 */
export function withAccount(schema: Record<string, unknown>, args: Record<string, unknown>, accountId: string | undefined): Record<string, unknown> {
  const properties = schema.properties;
  const takesAccount = typeof properties === "object" && properties !== null && "account_id" in properties;
  // Unset also means null or "": what an app-wide account param gives before one is picked.
  const given = args.account_id !== undefined && args.account_id !== null && args.account_id !== "";
  if (given || !takesAccount) return args;
  const { account_id: _unset, ...rest } = args;
  return accountId ? { ...rest, account_id: accountId } : rest;
}

