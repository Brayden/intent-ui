import { DurableObject } from "cloudflare:workers";
import { CloudError, CloudStore } from "./store";
import type { Account, KeyTarget, Project, ProjectDesign, ProjectDetail, ProjectUpdate, PublishableKey } from "./types";

/** A store call's outcome across the RPC boundary (error classes don't survive it). */
export type Result<T> = { ok: true; value: T } | { ok: false; status: number; message: string };

async function result<T>(work: () => T | Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof CloudError) return { ok: false, status: error.status, message: error.message };
    throw error;
  }
}

/**
 * Every account, project and key of the managed service, in one Durable Object (SQLite). Key
 * lookups from the managed API are cached by the caller, so this sees one per key per minute.
 */
export class CloudDirectory extends DurableObject<Record<string, unknown>> {
  private readonly store: CloudStore;

  constructor(ctx: DurableObjectState, env: Record<string, unknown>) {
    super(ctx, env);
    const masterSecret = typeof env.PROJECT_SECRETS_KEY === "string" ? env.PROJECT_SECRETS_KEY : undefined;
    this.store = new CloudStore(ctx.storage.sql, masterSecret);
  }

  signUp(email: string, password: string): Promise<Result<{ account: Account; sessionToken: string }>> {
    return result(() => this.store.signUp(email, password));
  }
  logIn(email: string, password: string): Promise<Result<string>> {
    return result(() => this.store.logIn(email, password));
  }
  accountForSession(token: string): Promise<Account | null> {
    return this.store.accountForSession(token);
  }
  logOut(token: string): Promise<void> {
    return this.store.logOut(token);
  }
  listProjects(accountId: string): Project[] {
    return this.store.listProjects(accountId);
  }
  createProject(accountId: string, name: string): Promise<Result<Project>> {
    return result(() => this.store.createProject(accountId, name));
  }
  project(accountId: string, projectId: string): Promise<Result<ProjectDetail>> {
    return result(() => this.store.project(accountId, projectId));
  }
  updateProject(accountId: string, projectId: string, update: ProjectUpdate): Promise<Result<ProjectDetail>> {
    return result(() => this.store.updateProject(accountId, projectId, update));
  }
  createKey(accountId: string, projectId: string): Promise<Result<PublishableKey>> {
    return result(() => this.store.createKey(accountId, projectId));
  }
  revokeKey(accountId: string, projectId: string, keyId: string): Promise<Result<void>> {
    return result(() => this.store.revokeKey(accountId, projectId, keyId));
  }
  rotateSecret(accountId: string, projectId: string): Promise<Result<string>> {
    return result(() => this.store.rotateSecret(accountId, projectId));
  }
  setAnthropicKey(accountId: string, projectId: string, key: string): Promise<Result<ProjectDetail>> {
    return result(() => this.store.setAnthropicKey(accountId, projectId, key));
  }
  removeAnthropicKey(accountId: string, projectId: string): Promise<Result<ProjectDetail>> {
    return result(() => this.store.removeAnthropicKey(accountId, projectId));
  }
  design(accountId: string, projectId: string): Promise<Result<ProjectDesign>> {
    return result(() => this.store.design(accountId, projectId));
  }
  saveDesign(accountId: string, projectId: string, text: string): Promise<Result<ProjectDesign>> {
    return result(() => this.store.saveDesign(accountId, projectId, text));
  }
  keyTarget(key: string): Promise<KeyTarget | null> {
    return this.store.keyTarget(key);
  }
  consumeGeneration(projectId: string): boolean {
    return this.store.consumeGeneration(projectId);
  }
  recordUsage(projectId: string, inputTokens: number, outputTokens: number): void {
    this.store.recordUsage(projectId, inputTokens, outputTokens);
  }
}
