import type { Result } from "./CloudDirectory";
import { CloudError, CloudStore, type Sql } from "./store";
import type { Account, KeyTarget, Project, ProjectDesign, ProjectDetail, ProjectUpdate, PublishableKey } from "./types";

/** The CloudDirectory as the APIs use it: the Durable Object's stub, or the store in-process (tests). */
export type DirectoryApi = {
  signUp(email: string, password: string): Promise<Result<{ account: Account; sessionToken: string }>>;
  logIn(email: string, password: string): Promise<Result<string>>;
  accountForSession(token: string): Promise<Account | null>;
  logOut(token: string): Promise<void>;
  listProjects(accountId: string): Promise<Project[]>;
  createProject(accountId: string, name: string): Promise<Result<Project>>;
  project(accountId: string, projectId: string): Promise<Result<ProjectDetail>>;
  updateProject(accountId: string, projectId: string, update: ProjectUpdate): Promise<Result<ProjectDetail>>;
  createKey(accountId: string, projectId: string): Promise<Result<PublishableKey>>;
  revokeKey(accountId: string, projectId: string, keyId: string): Promise<Result<void>>;
  rotateSecret(accountId: string, projectId: string): Promise<Result<string>>;
  setAnthropicKey(accountId: string, projectId: string, key: string): Promise<Result<ProjectDetail>>;
  removeAnthropicKey(accountId: string, projectId: string): Promise<Result<ProjectDetail>>;
  design(accountId: string, projectId: string): Promise<Result<ProjectDesign>>;
  saveDesign(accountId: string, projectId: string, text: string): Promise<Result<ProjectDesign>>;
  keyTarget(key: string): Promise<KeyTarget | null>;
  consumeGeneration(projectId: string): Promise<boolean>;
  recordUsage(projectId: string, inputTokens: number, outputTokens: number): Promise<void>;
};

/** The directory backed by a store in this process (local tools and tests). */
export function localDirectory(sql: Sql, masterSecret?: string): DirectoryApi {
  const store = new CloudStore(sql, masterSecret);
  const wrap = async <T>(work: () => T | Promise<T>): Promise<Result<T>> => {
    try {
      return { ok: true, value: await work() };
    } catch (error) {
      if (error instanceof CloudError) return { ok: false, status: error.status, message: error.message };
      throw error;
    }
  };
  return {
    signUp: (email, password) => wrap(() => store.signUp(email, password)),
    logIn: (email, password) => wrap(() => store.logIn(email, password)),
    accountForSession: (token) => store.accountForSession(token),
    logOut: (token) => store.logOut(token),
    listProjects: async (accountId) => store.listProjects(accountId),
    createProject: (accountId, name) => wrap(() => store.createProject(accountId, name)),
    project: (accountId, projectId) => wrap(() => store.project(accountId, projectId)),
    updateProject: (accountId, projectId, update) => wrap(() => store.updateProject(accountId, projectId, update)),
    createKey: (accountId, projectId) => wrap(() => store.createKey(accountId, projectId)),
    revokeKey: (accountId, projectId, keyId) => wrap(() => store.revokeKey(accountId, projectId, keyId)),
    rotateSecret: (accountId, projectId) => wrap(() => store.rotateSecret(accountId, projectId)),
    setAnthropicKey: (accountId, projectId, key) => wrap(() => store.setAnthropicKey(accountId, projectId, key)),
    removeAnthropicKey: (accountId, projectId) => wrap(() => store.removeAnthropicKey(accountId, projectId)),
    design: (accountId, projectId) => wrap(() => store.design(accountId, projectId)),
    saveDesign: (accountId, projectId, text) => wrap(() => store.saveDesign(accountId, projectId, text)),
    keyTarget: (key) => store.keyTarget(key),
    consumeGeneration: async (projectId) => store.consumeGeneration(projectId),
    recordUsage: async (projectId, input, output) => store.recordUsage(projectId, input, output),
  };
}
