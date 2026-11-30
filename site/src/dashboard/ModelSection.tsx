import { Badge, Banner, Button, Input, SensitiveInput } from "@cloudflare/kumo";
import { useState, type FormEvent } from "react";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

type Props = {
  project: ProjectDetail;
  onSaveKey: (key: string) => Promise<void>;
  onRemoveKey: () => Promise<void>;
  onSaveGeneration: (update: { model?: string | null; dailyGenerationLimit?: number }) => Promise<void>;
};

/** The project's Anthropic API key (required: every generation uses it), model and daily limit. */
export function ModelSection({ project, onSaveKey, onRemoveKey, onSaveGeneration }: Props) {
  const [key, setKey] = useState("");
  const [model, setModel] = useState(project.model ?? "");
  const [limit, setLimit] = useState(String(project.dailyGenerationLimit));
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"key" | "generation" | null>(null);

  const run = async (which: "key" | "generation", work: () => Promise<void>) => {
    setPending(which);
    setError(null);
    try {
      await work();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(null);
    }
  };
  const saveKey = (event: FormEvent) => {
    event.preventDefault();
    void run("key", async () => {
      await onSaveKey(key);
      setKey("");
    });
  };
  const saveGeneration = (event: FormEvent) => {
    event.preventDefault();
    void run("generation", () => onSaveGeneration({ model: model.trim() || null, dailyGenerationLimit: Number(limit) }));
  };

  return (
    <Section
      title="Anthropic API key"
      description="Generations run on your own Anthropic account: they're billed there, under your limits and data terms. Get a key in the Anthropic Console."
      actions={project.anthropicKey ? <Badge variant="success">Connected</Badge> : <Badge variant="warning">Required</Badge>}
    >
      {project.anthropicKey && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-kumo-hairline px-3 py-2">
          <span className="font-mono text-sm">sk-ant-…{project.anthropicKey.hint}</span>
          <span className="text-xs text-kumo-subtle">Added {new Date(project.anthropicKey.updatedAt).toLocaleString()}</span>
          <Button size="sm" variant="secondary-destructive" onClick={() => void run("key", onRemoveKey)}>
            Remove
          </Button>
        </div>
      )}
      <form onSubmit={saveKey} className="flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1">
          <SensitiveInput
            label={project.anthropicKey ? "Replace the key" : "Your Anthropic API key"}
            placeholder="sk-ant-…"
            value={key}
            onValueChange={setKey}
            autoComplete="off"
          />
        </div>
        <Button type="submit" variant="primary" loading={pending === "key"} disabled={!key.trim()}>
          {project.anthropicKey ? "Replace" : "Save key"}
        </Button>
      </form>
      <p className="m-0 text-xs text-kumo-subtle">We check the key with Anthropic, then store it encrypted. It's only used on our servers and never shown again.</p>
      <form onSubmit={saveGeneration} className="flex flex-wrap items-end gap-2 border-t border-kumo-hairline pt-4">
        <div className="min-w-48 flex-1">
          <Input label="Model" placeholder="claude-opus-5-5 (default)" value={model} onChange={(event) => setModel(event.target.value)} />
        </div>
        <div className="w-40 shrink-0">
          <Input className="w-full" label="Daily limit" type="number" min={1} value={limit} onChange={(event) => setLimit(event.target.value)} />
        </div>
        <Button type="submit" loading={pending === "generation"}>
          Save
        </Button>
      </form>
      <p className="m-0 text-xs text-kumo-subtle">The daily limit caps generations per day (UTC) across all your users, as a guard on your Anthropic bill.</p>
      {error && <Banner variant="error" description={error} />}
    </Section>
  );
}
