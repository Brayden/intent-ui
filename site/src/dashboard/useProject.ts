import { useCallback, useEffect, useState } from "react";
import { cloud, type ProjectDetail } from "./api";

/** One project, with actions that update it in place. */
export function useProject(id: string) {
  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    cloud
      .project(id)
      .then((next) => {
        setProject(next);
        setError(null);
      })
      .catch((cause: Error) => setError(cause.message));
  }, [id]);
  useEffect(reload, [reload]);

  const actions = {
    rename: async (name: string) => setProject(await cloud.updateProject(id, { name })),
    setOrigins: async (allowedOrigins: string[]) => setProject(await cloud.updateProject(id, { allowedOrigins })),
    setAnonymous: async (allowAnonymous: boolean) => setProject(await cloud.updateProject(id, { allowAnonymous })),
    setAnthropicKey: async (key: string) => setProject(await cloud.setAnthropicKey(id, key)),
    removeAnthropicKey: async () => setProject(await cloud.removeAnthropicKey(id)),
    setGeneration: async (update: { model?: string | null; dailyGenerationLimit?: number }) => setProject(await cloud.updateProject(id, update)),
    createKey: async () => {
      await cloud.createKey(id);
      reload();
    },
    revokeKey: async (keyId: string) => {
      await cloud.revokeKey(id, keyId);
      reload();
    },
    rotateSecret: async () => {
      const secret = await cloud.rotateSecret(id);
      reload();
      return secret;
    },
  };
  return { project, error, actions };
}
