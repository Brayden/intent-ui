import { Banner, Button, Input } from "@cloudflare/kumo";
import { X } from "@phosphor-icons/react";
import { useState, type FormEvent } from "react";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

/** Where the keys may be used: browsers send their real origin, so other sites can't use them. */
export function OriginsSection({ project, onSave }: { project: ProjectDetail; onSave: (origins: string[]) => Promise<void> }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = async (origins: string[]) => {
    setError(null);
    try {
      await onSave(origins);
      setDraft("");
    } catch (cause) {
      setError((cause as Error).message);
    }
  };
  const add = (event: FormEvent) => {
    event.preventDefault();
    if (draft.trim()) void save([...project.allowedOrigins, draft.trim()]);
  };

  return (
    <Section title="Allowed origins" description="The sites that may use this project's keys. Add every domain your app runs on, and http://localhost:<port> for development.">
      {project.allowedOrigins.length === 0 && (
        <Banner variant="alert" title="Add an origin to start" description="Until you do, the keys are refused everywhere." />
      )}
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {project.allowedOrigins.map((origin) => (
          <li key={origin} className="flex items-center justify-between gap-2 rounded-md border border-kumo-hairline px-3 py-1.5 font-mono text-sm">
            {origin}
            <Button
              size="xs"
              variant="ghost"
              shape="square"
              icon={X}
              aria-label={`Remove ${origin}`}
              title={`Remove ${origin}`}
              onClick={() => void save(project.allowedOrigins.filter((other) => other !== origin))}
            />
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Input aria-label="Origin to allow" placeholder="https://app.example.com" value={draft} onChange={(event) => setDraft(event.target.value)} />
        </div>
        <Button type="submit" disabled={!draft.trim()}>
          Add
        </Button>
      </form>
      {error && <Banner variant="error" description={error} />}
    </Section>
  );
}
