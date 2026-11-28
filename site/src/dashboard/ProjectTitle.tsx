import { Button, Input } from "@cloudflare/kumo";
import { PencilSimple } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";

/** The project's name, renamed in place (Enter saves, Escape cancels). */
export function ProjectTitle({ name, onRename }: { name: string; onRename: (name: string) => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const next = draft?.trim() ?? "";
    if (!next || next === name) return setDraft(null);
    setPending(true);
    setError(null);
    try {
      await onRename(next);
      setDraft(null);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(false);
    }
  };

  if (draft === null) {
    return (
      <div className="flex items-center gap-2">
        <h1 className="m-0 text-2xl font-semibold text-kumo-strong">{name}</h1>
        <Button variant="ghost" size="xs" shape="square" icon={PencilSimple} aria-label="Rename project" onClick={() => setDraft(name)} />
      </div>
    );
  }
  return (
    <form onSubmit={(event) => void save(event)} className="flex flex-wrap items-start gap-2">
      <div className="w-full max-w-sm">
        <Input
          aria-label="Project name"
          autoFocus
          maxLength={80}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && setDraft(null)}
          error={error ?? undefined}
        />
      </div>
      <Button type="submit" variant="primary" loading={pending} disabled={!draft.trim()}>
        Save
      </Button>
      <Button variant="ghost" onClick={() => setDraft(null)}>
        Cancel
      </Button>
    </form>
  );
}
