import { brandTokensIssue } from "../../../shared/theme";
import { designIssue } from "../../../worker/llm/design";
import { constantTimeEqual, decryptSecret, encryptSecret, hashPassword, randomString, sha256 } from "./crypto";
import { checkLimit, checkModel, CloudError, normalizeOrigin } from "./rules";
import type { Account, KeyTarget, Project, ProjectDesign, ProjectDetail, ProjectUpdate, PublishableKey, Usage } from "./types";

export { CloudError, normalizeOrigin };

/*
 * Accounts, sessions, projects, publishable keys and usage for the managed API. Plain logic over
 * SQL, so it runs in the CloudDirectory Durable Object and in tests (bun:sqlite) alike.
 */

/** The part of Durable Object SQL storage this uses. */
export type Sql = { exec(query: string, ...bindings: any[]): { toArray(): unknown[] } }; // eslint-disable-line @typescript-eslint/no-explicit-any -- SqlStorage's own binding type

const SESSION_DAYS = 30;
const MAX_FAILED_LOGINS = 10;
const LOCKOUT_MINUTES = 15;
const DEFAULT_DAILY_LIMIT = 200;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const now = () => new Date().toISOString();
const today = () => now().slice(0, 10);
const newId = (prefix: string) => `${prefix}_${randomString(16)}`;
const newPublishableKey = () => `pk_live_${randomString(24)}`;
const newSecretKey = () => `sk_live_${randomString(40)}`;

type ProjectRow = {
  id: string;
  account_id: string;
  name: string;
  created_at: string;
  allowed_origins: string;
  allow_anonymous: number;
  daily_limit: number;
  secret: string | null;
  secret_created_at: string | null;
  anthropic_key: string | null;
  anthropic_key_hint: string | null;
  anthropic_key_updated_at: string | null;
  model: string | null;
  connections: string | null;
  design: string | null;
  design_updated_at: string | null;
  brand_tokens: string | null;
};

/** Columns added after the first version (ALTER TABLE for directories created before them). */
const ADDED_PROJECT_COLUMNS = ["anthropic_key TEXT", "anthropic_key_hint TEXT", "anthropic_key_updated_at TEXT", "model TEXT", "connections TEXT", "design TEXT", "design_updated_at TEXT", "brand_tokens TEXT"];

const brandTokensOf = (row: ProjectRow): Record<string, string> => {
  try {
    return row.brand_tokens ? (JSON.parse(row.brand_tokens) as Record<string, string>) : {};
  } catch {
    return {};
  }
};
/** Versions of a project's design rules kept for looking back. */
const DESIGN_VERSIONS = 20;

const connectionsOf = (row: ProjectRow): "all" | "page" => (row.connections === "page" ? "page" : "all");
type KeyRow = { id: string; key: string; created_at: string; revoked_at: string | null };

export class CloudStore {
  /**
   * `masterSecret` (the PROJECT_SECRETS_KEY Worker secret) encrypts projects' Anthropic keys at
   * rest; without it they can't be saved or used.
   */
  constructor(
    private readonly sql: Sql,
    private readonly masterSecret?: string,
  ) {
    sql.exec(`
      CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, created_at TEXT NOT NULL, failed_logins INTEGER NOT NULL DEFAULT 0, locked_until TEXT);
      CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL, expires_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, name TEXT NOT NULL, created_at TEXT NOT NULL, allowed_origins TEXT NOT NULL, allow_anonymous INTEGER NOT NULL, daily_limit INTEGER NOT NULL, secret TEXT, secret_created_at TEXT);
      CREATE TABLE IF NOT EXISTS keys (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, key TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, revoked_at TEXT);
      CREATE TABLE IF NOT EXISTS design_versions (id INTEGER PRIMARY KEY AUTOINCREMENT, project_id TEXT NOT NULL, saved_at TEXT NOT NULL, text TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS usage (project_id TEXT NOT NULL, day TEXT NOT NULL, generations INTEGER NOT NULL DEFAULT 0, input_tokens INTEGER NOT NULL DEFAULT 0, output_tokens INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (project_id, day));
    `);
    for (const column of ADDED_PROJECT_COLUMNS) {
      try {
        sql.exec(`ALTER TABLE projects ADD COLUMN ${column}`);
      } catch {
        // Already there.
      }
    }
  }

  // Accounts and sessions

  async signUp(email: string, password: string): Promise<{ account: Account; sessionToken: string }> {
    const normalized = email.trim().toLowerCase();
    if (!EMAIL.test(normalized)) throw new CloudError(400, "Enter a valid email address");
    if (password.length < 10) throw new CloudError(400, "Use a password of at least 10 characters");
    if (this.rows("SELECT 1 FROM accounts WHERE email = ?", normalized).length > 0) throw new CloudError(409, "There's already an account with that email. Log in instead.");
    const { hash, salt } = await hashPassword(password);
    const account: Account = { id: newId("acct"), email: normalized, createdAt: now() };
    this.sql.exec("INSERT INTO accounts (id, email, password_hash, salt, created_at) VALUES (?, ?, ?, ?, ?)", account.id, account.email, hash, salt, account.createdAt);
    this.createProject(account.id, "My project");
    return { account, sessionToken: await this.startSession(account.id) };
  }

  async logIn(email: string, password: string): Promise<string> {
    const [row] = this.rows<{ id: string; password_hash: string; salt: string; failed_logins: number; locked_until: string | null }>("SELECT * FROM accounts WHERE email = ?", email.trim().toLowerCase());
    const wrong = new CloudError(401, "That email and password don't match an account");
    if (!row) {
      await hashPassword(password); // same timing as a real check
      throw wrong;
    }
    if (row.locked_until && row.locked_until > now()) throw new CloudError(429, "Too many attempts. Try again in a few minutes.");
    const { hash } = await hashPassword(password, row.salt);
    if (!constantTimeEqual(hash, row.password_hash)) {
      const failed = row.failed_logins + 1;
      const lock = failed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCKOUT_MINUTES * 60_000).toISOString() : null;
      this.sql.exec("UPDATE accounts SET failed_logins = ?, locked_until = ? WHERE id = ?", lock ? 0 : failed, lock, row.id);
      throw wrong;
    }
    this.sql.exec("UPDATE accounts SET failed_logins = 0, locked_until = NULL WHERE id = ?", row.id);
    return this.startSession(row.id);
  }

  private async startSession(accountId: string): Promise<string> {
    const token = randomString(48);
    const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000).toISOString();
    this.sql.exec("INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)", await sha256(token), accountId, expires);
    return token;
  }

  async accountForSession(token: string): Promise<Account | null> {
    const [row] = this.rows<{ id: string; email: string; created_at: string; expires_at: string }>(
        "SELECT a.id, a.email, a.created_at, s.expires_at FROM sessions s JOIN accounts a ON a.id = s.account_id WHERE s.token_hash = ?",
        await sha256(token),
      );
    return row && row.expires_at > now() ? { id: row.id, email: row.email, createdAt: row.created_at } : null;
  }

  async logOut(token: string): Promise<void> {
    this.sql.exec("DELETE FROM sessions WHERE token_hash = ?", await sha256(token));
  }

  // Projects and keys

  listProjects(accountId: string): Project[] {
    return this.rows<ProjectRow>("SELECT * FROM projects WHERE account_id = ? ORDER BY created_at", accountId).map((row) => this.toProject(row));
  }

  createProject(accountId: string, name: string): Project {
    const id = newId("proj");
    const trimmed = name.trim().slice(0, 80) || "Untitled project";
    this.sql.exec("INSERT INTO projects (id, account_id, name, created_at, allowed_origins, allow_anonymous, daily_limit) VALUES (?, ?, ?, ?, '[]', 1, ?)", id, accountId, trimmed, now(), DEFAULT_DAILY_LIMIT);
    this.createKey(accountId, id);
    return this.project(accountId, id);
  }

  project(accountId: string, projectId: string): ProjectDetail {
    const row = this.ownedRow(accountId, projectId);
    const usage = this.rows<{ day: string; generations: number; input_tokens: number; output_tokens: number }>("SELECT * FROM usage WHERE project_id = ? ORDER BY day DESC LIMIT 30", projectId).map((u): Usage => ({ day: u.day, generations: u.generations, inputTokens: u.input_tokens, outputTokens: u.output_tokens }));
    return { ...this.toProject(row), usage };
  }

  updateProject(accountId: string, projectId: string, update: ProjectUpdate): ProjectDetail {
    const row = this.ownedRow(accountId, projectId);
    const name = update.name === undefined ? row.name : update.name.trim().slice(0, 80) || row.name;
    const origins = update.allowedOrigins === undefined ? row.allowed_origins : JSON.stringify([...new Set(update.allowedOrigins.map(normalizeOrigin))]);
    const anonymous = update.allowAnonymous === undefined ? row.allow_anonymous : update.allowAnonymous ? 1 : 0;
    const model = update.model === undefined ? row.model : checkModel(update.model);
    const limit = update.dailyGenerationLimit === undefined ? row.daily_limit : checkLimit(update.dailyGenerationLimit);
    if (update.connections !== undefined && update.connections !== "all" && update.connections !== "page") throw new CloudError(400, 'Connections must be "all" or "page"');
    const connections = update.connections ?? connectionsOf(row);
    if (update.brandTokens !== undefined) {
      const problem = brandTokensIssue(update.brandTokens);
      if (problem) throw new CloudError(400, problem);
    }
    const brandTokens = update.brandTokens === undefined ? row.brand_tokens : JSON.stringify(update.brandTokens);
    this.sql.exec(
      "UPDATE projects SET name = ?, allowed_origins = ?, allow_anonymous = ?, model = ?, daily_limit = ?, connections = ?, brand_tokens = ? WHERE id = ?",
      name,
      origins,
      anonymous,
      model,
      limit,
      connections,
      brandTokens,
      projectId,
    );
    return this.project(accountId, projectId);
  }

  /** Saves the project's Anthropic API key, encrypted. The caller checks it works first. */
  async setAnthropicKey(accountId: string, projectId: string, key: string): Promise<ProjectDetail> {
    this.ownedRow(accountId, projectId);
    const trimmed = key.trim();
    if (!trimmed.startsWith("sk-ant-")) throw new CloudError(400, "That doesn't look like an Anthropic API key (sk-ant-…)");
    const sealed = await encryptSecret(trimmed, this.requireMasterSecret());
    this.sql.exec(
      "UPDATE projects SET anthropic_key = ?, anthropic_key_hint = ?, anthropic_key_updated_at = ? WHERE id = ?",
      sealed,
      trimmed.slice(-4),
      now(),
      projectId,
    );
    return this.project(accountId, projectId);
  }

  removeAnthropicKey(accountId: string, projectId: string): ProjectDetail {
    this.ownedRow(accountId, projectId);
    this.sql.exec("UPDATE projects SET anthropic_key = NULL, anthropic_key_hint = NULL, anthropic_key_updated_at = NULL WHERE id = ?", projectId);
    return this.project(accountId, projectId);
  }

  /** The project's design rules and their recent versions. */
  design(accountId: string, projectId: string): ProjectDesign {
    const row = this.ownedRow(accountId, projectId);
    const versions = this.rows<{ id: number; saved_at: string; text: string }>("SELECT id, saved_at, text FROM design_versions WHERE project_id = ? ORDER BY id DESC", projectId);
    return { text: row.design ?? "", updatedAt: row.design_updated_at, versions: versions.map((v) => ({ id: v.id, savedAt: v.saved_at, text: v.text })) };
  }

  /** Saves the design rules (kept as written; the model reads a compact form) and keeps the version. */
  saveDesign(accountId: string, projectId: string, text: string): ProjectDesign {
    const row = this.ownedRow(accountId, projectId);
    const problem = designIssue(text);
    if (problem) throw new CloudError(400, problem);
    const trimmed = text.trim();
    if (trimmed === (row.design ?? "")) return this.design(accountId, projectId);
    const at = now();
    this.sql.exec("UPDATE projects SET design = ?, design_updated_at = ? WHERE id = ?", trimmed || null, trimmed ? at : null, projectId);
    if (row.design) {
      // The version being replaced, so it can be restored.
      this.sql.exec("INSERT INTO design_versions (project_id, saved_at, text) VALUES (?, ?, ?)", projectId, row.design_updated_at ?? at, row.design);
      this.sql.exec("DELETE FROM design_versions WHERE project_id = ? AND id NOT IN (SELECT id FROM design_versions WHERE project_id = ? ORDER BY id DESC LIMIT ?)", projectId, projectId, DESIGN_VERSIONS);
    }
    return this.design(accountId, projectId);
  }

  private requireMasterSecret(): string {
    if (!this.masterSecret) throw new CloudError(500, "The service can't store API keys yet (PROJECT_SECRETS_KEY isn't set)");
    return this.masterSecret;
  }

  createKey(accountId: string, projectId: string): PublishableKey {
    this.ownedRow(accountId, projectId);
    const key: PublishableKey = { id: newId("key"), key: newPublishableKey(), createdAt: now(), revokedAt: null };
    this.sql.exec("INSERT INTO keys (id, project_id, key, created_at) VALUES (?, ?, ?, ?)", key.id, projectId, key.key, key.createdAt);
    return key;
  }

  revokeKey(accountId: string, projectId: string, keyId: string): void {
    this.ownedRow(accountId, projectId);
    this.sql.exec("UPDATE keys SET revoked_at = ? WHERE id = ? AND project_id = ? AND revoked_at IS NULL", now(), keyId, projectId);
  }

  /** A new secret key (for signing user tokens). Returned once; the previous one stops working. */
  rotateSecret(accountId: string, projectId: string): string {
    this.ownedRow(accountId, projectId);
    const secret = newSecretKey();
    this.sql.exec("UPDATE projects SET secret = ?, secret_created_at = ? WHERE id = ?", secret, now(), projectId);
    return secret;
  }

  // The managed API

  /** What a live publishable key may do, or null if it doesn't exist or was revoked. */
  async keyTarget(key: string): Promise<KeyTarget | null> {
    const [row] = this.rows<ProjectRow>("SELECT p.* FROM keys k JOIN projects p ON p.id = k.project_id WHERE k.key = ? AND k.revoked_at IS NULL", key);
    if (!row) return null;
    const anthropicKey = row.anthropic_key && this.masterSecret ? await decryptSecret(row.anthropic_key, this.masterSecret) : null;
    return {
      projectId: row.id,
      allowedOrigins: JSON.parse(row.allowed_origins) as string[],
      allowAnonymous: row.allow_anonymous === 1,
      secret: row.secret,
      anthropicKey,
      model: row.model,
      connections: connectionsOf(row),
      design: row.design || null,
      brandTokens: brandTokensOf(row),
    };
  }

  /** Counts one model-backed request against today's limit; false once it's reached. */
  consumeGeneration(projectId: string): boolean {
    const [project] = this.rows<{ daily_limit: number }>("SELECT daily_limit FROM projects WHERE id = ?", projectId);
    if (!project) return false;
    const [used] = this.rows<{ generations: number }>("SELECT generations FROM usage WHERE project_id = ? AND day = ?", projectId, today());
    if ((used?.generations ?? 0) >= project.daily_limit) return false;
    this.sql.exec(
      "INSERT INTO usage (project_id, day, generations) VALUES (?, ?, 1) ON CONFLICT (project_id, day) DO UPDATE SET generations = generations + 1",
      projectId,
      today(),
    );
    return true;
  }

  recordUsage(projectId: string, inputTokens: number, outputTokens: number): void {
    this.sql.exec(
      "INSERT INTO usage (project_id, day, input_tokens, output_tokens) VALUES (?, ?, ?, ?) ON CONFLICT (project_id, day) DO UPDATE SET input_tokens = input_tokens + excluded.input_tokens, output_tokens = output_tokens + excluded.output_tokens",
      projectId,
      today(),
      inputTokens,
      outputTokens,
    );
  }

  /** Rows of a query, typed by the caller (the schema above). */
  private rows<T = Record<string, unknown>>(query: string, ...bindings: unknown[]): T[] {
    return this.sql.exec(query, ...bindings).toArray() as T[];
  }

  private ownedRow(accountId: string, projectId: string): ProjectRow {
    const [row] = this.rows<ProjectRow>("SELECT * FROM projects WHERE id = ? AND account_id = ?", projectId, accountId);
    if (!row) throw new CloudError(404, "No such project");
    return row;
  }

  private toProject(row: ProjectRow): Project {
    const keys = this.rows<KeyRow>("SELECT * FROM keys WHERE project_id = ? ORDER BY created_at", row.id);
    return {
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      allowedOrigins: JSON.parse(row.allowed_origins) as string[],
      allowAnonymous: row.allow_anonymous === 1,
      dailyGenerationLimit: row.daily_limit,
      keys: keys.map((k) => ({ id: k.id, key: k.key, createdAt: k.created_at, revokedAt: k.revoked_at })),
      secretCreatedAt: row.secret_created_at,
      anthropicKey: row.anthropic_key_hint && row.anthropic_key_updated_at ? { hint: row.anthropic_key_hint, updatedAt: row.anthropic_key_updated_at } : null,
      model: row.model,
      connections: connectionsOf(row),
      brandTokens: brandTokensOf(row),
      design: row.design && row.design_updated_at ? { characters: row.design.length, updatedAt: row.design_updated_at } : null,
    };
  }
}
