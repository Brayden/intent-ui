import type { Account, Project, ProjectDesign, ProjectDetail, ProjectUpdate, PublishableKey } from "../../worker/cloud/types";

export type { Account, Project, ProjectDesign, ProjectDetail, PublishableKey };

/** A dashboard API failure, with the server's message. */
export class CloudApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function call<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/cloud${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = (await response.json().catch(() => ({}))) as { error?: string };
  if (!response.ok) throw new CloudApiError(json.error ?? response.statusText, response.status);
  return json as T;
}

export const cloud = {
  me: () => call<{ account: Account }>("GET", "/me").then((r) => r.account),
  signUp: (email: string, password: string) => call<{ account: Account }>("POST", "/signup", { email, password }).then((r) => r.account),
  logIn: (email: string, password: string) => call<{ account: Account }>("POST", "/login", { email, password }).then((r) => r.account),
  logOut: () => call<{ ok: true }>("POST", "/logout", {}),
  projects: () => call<Project[]>("GET", "/projects"),
  createProject: (name: string) => call<Project>("POST", "/projects", { name }),
  project: (id: string) => call<ProjectDetail>("GET", `/projects/${id}`),
  updateProject: (id: string, update: ProjectUpdate) => call<ProjectDetail>("PUT", `/projects/${id}`, update),
  createKey: (id: string) => call<PublishableKey>("POST", `/projects/${id}/keys`, {}),
  revokeKey: (id: string, keyId: string) => call<{ ok: true }>("DELETE", `/projects/${id}/keys/${keyId}`),
  rotateSecret: (id: string) => call<{ secret: string }>("POST", `/projects/${id}/secret`, {}).then((r) => r.secret),
  setAnthropicKey: (id: string, key: string) => call<ProjectDetail>("PUT", `/projects/${id}/anthropic-key`, { key }),
  removeAnthropicKey: (id: string) => call<ProjectDetail>("DELETE", `/projects/${id}/anthropic-key`),
  design: (id: string) => call<ProjectDesign>("GET", `/projects/${id}/design`),
  saveDesign: (id: string, design: string) => call<ProjectDesign>("PUT", `/projects/${id}/design`, { design }),
};
