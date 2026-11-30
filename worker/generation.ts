/*
 * Model-backed operations, for hosts that meter or limit them (`beforeGenerate`, `onUsage` in the
 * server handler's options). Every request that can call the model is one of these kinds.
 */

/** compose: ⌘K on a generated page; page: an intent that opens a page; intent: an intent's overlay;
 * amend: right-click change on a generated page; edit: right-click change on a host page;
 * research: re-running a web research source. */
export type GenerationKind = "compose" | "page" | "intent" | "amend" | "edit" | "research";

export type GenerationContext = {
  kind: GenerationKind;
  /** The user from the host's session. */
  userId: string;
  request: Request;
};

/** Tokens one model call used. A request may make several calls (tool loops, repairs). */
export type ModelUsage = {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

/** Normalizes the Messages API's usage object. */
export function toModelUsage(model: string, usage: Record<string, number>): ModelUsage {
  return {
    model,
    inputTokens: usage.input_tokens ?? 0,
    outputTokens: usage.output_tokens ?? 0,
    cacheReadTokens: usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: usage.cache_creation_input_tokens ?? 0,
  };
}
