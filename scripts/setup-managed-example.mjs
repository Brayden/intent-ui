#!/usr/bin/env node
/**
 * Points the example host at the managed API on your local site, so you can test the hosted
 * version end to end:
 *   1. signs up (or logs in) a dev account on the site's dashboard API,
 *   2. allows the example host's origin on its project,
 *   3. gives the project your Anthropic API key (ANTHROPIC_API_KEY from the environment, or from
 *      the repo's .dev.vars): every project brings its own,
 *   4. writes the project's publishable key to examples/host/.env.local.
 *
 * Run the site first (`npm run dev:site`, port 5175), then `npm run setup:managed-example`, then
 * `npm run dev:example`. Settings: SITE_URL, HOST_ORIGIN, DEV_EMAIL, DEV_PASSWORD, ANTHROPIC_API_KEY.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE_URL = (process.env.SITE_URL ?? "http://localhost:5175").replace(/\/+$/, "");
const HOST_ORIGIN = process.env.HOST_ORIGIN ?? "http://localhost:5174";
const EMAIL = process.env.DEV_EMAIL ?? "dev@intent-ui.local";
const PASSWORD = process.env.DEV_PASSWORD ?? "intent-ui-dev-password";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ENV_FILE = resolve(ROOT, "examples/host/.env.local");

/** The Anthropic key to give the project: the environment's, else the repo's .dev.vars. */
function anthropicKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  try {
    return /^ANTHROPIC_API_KEY=(.+)$/m.exec(readFileSync(resolve(ROOT, ".dev.vars"), "utf8"))?.[1]?.trim();
  } catch {
    return undefined;
  }
}

let cookie = "";
async function call(method, path, body) {
  const response = await fetch(`${SITE_URL}/api/cloud${path}`, {
    method,
    headers: { origin: SITE_URL, cookie, ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookie = response.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";")[0];
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json };
}

function fail(message) {
  console.error(`\x1b[31mError:\x1b[0m ${message}`);
  process.exit(1);
}

try {
  await fetch(SITE_URL);
} catch {
  fail(`Can't reach the site at ${SITE_URL}. Start it with \`npm run dev:site\` (and put PROJECT_SECRETS_KEY in site/.dev.vars).`);
}

const signup = await call("POST", "/signup", { email: EMAIL, password: PASSWORD });
if (signup.status === 409) {
  const login = await call("POST", "/login", { email: EMAIL, password: PASSWORD });
  if (login.status !== 200) fail(`Couldn't log in as ${EMAIL}: ${login.json.error ?? login.status}`);
} else if (signup.status !== 200) {
  fail(`Couldn't sign up: ${signup.json.error ?? signup.status}`);
}

const projects = await call("GET", "/projects");
const project = projects.json[0];
if (!project) fail("The account has no project.");
const origins = [...new Set([...project.allowedOrigins, HOST_ORIGIN])];
const updated = await call("PUT", `/projects/${project.id}`, { allowedOrigins: origins });
if (updated.status !== 200) fail(`Couldn't allow ${HOST_ORIGIN}: ${updated.json.error ?? updated.status}`);
const anthropic = anthropicKey();
let anthropicNote;
if (project.anthropicKey && !anthropic) {
  anthropicNote = `Using the project's saved Anthropic key (…${project.anthropicKey.hint}).`;
} else if (anthropic) {
  const saved = await call("PUT", `/projects/${project.id}/anthropic-key`, { key: anthropic });
  if (saved.status !== 200) fail(`Couldn't save the Anthropic key: ${saved.json.error ?? saved.status}`);
  anthropicNote = `Saved your Anthropic key (…${saved.json.anthropicKey.hint}) to the project.`;
} else {
  anthropicNote = "\x1b[33mNo Anthropic key\x1b[0m: set ANTHROPIC_API_KEY (or add it in the dashboard) before generating.";
}
const key = updated.json.keys.find((candidate) => !candidate.revokedAt)?.key ?? (await call("POST", `/projects/${project.id}/keys`, {})).json.key;

let existing = "";
try {
  existing = readFileSync(ENV_FILE, "utf8");
} catch {
  // New file.
}
const kept = existing.split("\n").filter((line) => line && !/^VITE_INTENT_UI_(PUBLISHABLE_KEY|API_URL)=/.test(line));
writeFileSync(ENV_FILE, [...kept, `VITE_INTENT_UI_PUBLISHABLE_KEY=${key}`, `VITE_INTENT_UI_API_URL=${SITE_URL}`, ""].join("\n"));

console.log(`\x1b[32mDone.\x1b[0m Project "${project.name}" (${project.id}) allows ${origins.join(", ")}.
Wrote examples/host/.env.local with ${key}.
${anthropicNote}

Next: \`npm run dev:example\` and open ${HOST_ORIGIN}. The header says "Intent UI: managed API".
Dashboard: ${SITE_URL}/dashboard (log in as ${EMAIL} / ${PASSWORD}).
To go back to the self-hosted Worker, delete examples/host/.env.local.`);
