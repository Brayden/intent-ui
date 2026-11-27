/** What the dashboard and the managed API share about accounts, projects and keys. */

export type Account = { id: string; email: string; createdAt: string };

export type PublishableKey = { id: string; key: string; createdAt: string; revokedAt: string | null };

export type Usage = { day: string; generations: number; inputTokens: number; outputTokens: number };

export type Project = {
  id: string;
  name: string;
  createdAt: string;
  /** Front-end origins allowed to use the project's keys, e.g. "https://app.example.com". */
  allowedOrigins: string[];
  /** Whether browsers without a user token get an anonymous user (per browser). */
  allowAnonymous: boolean;
  /** Model-backed requests allowed per day (UTC). */
  dailyGenerationLimit: number;
  keys: PublishableKey[];
  /** When the secret key was last created; the key itself is only shown then. */
  secretCreatedAt: string | null;
  /**
   * The project's own Anthropic API key, which every generation uses (there's no shared key).
   * Only its last characters are ever shown again.
   */
  anthropicKey: { hint: string; updatedAt: string } | null;
  /** The model generations use; null for Intent UI's default. */
  model: string | null;
};

export type ProjectDetail = Project & { usage: Usage[] };

/** What the managed API needs to serve a publishable key. */
export type KeyTarget = {
  projectId: string;
  allowedOrigins: string[];
  allowAnonymous: boolean;
  secret: string | null;
  /** Decrypted for generation; null until the project adds one. */
  anthropicKey: string | null;
  model: string | null;
};

export type ProjectUpdate = Partial<Pick<Project, "name" | "allowedOrigins" | "allowAnonymous" | "model" | "dailyGenerationLimit">>;
