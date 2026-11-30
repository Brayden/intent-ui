import { Banner, Button, InputArea, Select } from "@cloudflare/kumo";
import { useEffect, useState } from "react";
import { DESIGN_LIMIT, normalizeDesign } from "../../../worker/llm/design";
import { cloud, type ProjectDesign } from "./api";
import { DESIGN_TEMPLATE } from "./designTemplate";
import { Section } from "./Section";

const when = (iso: string) => new Date(iso).toLocaleString();

/**
 * The product's design rules (a DESIGN.md, ADR 0022): what every generated page follows. Saved
 * versions can be restored into the editor.
 */
export function DesignSection({ projectId, onSaved }: { projectId: string; onSaved: () => void }) {
  const [saved, setSaved] = useState<ProjectDesign | null>(null);
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    cloud
      .design(projectId)
      .then((design) => {
        setSaved(design);
        setText(design.text);
      })
      .catch((cause: Error) => setError(cause.message));
  }, [projectId]);

  const size = normalizeDesign(text).length;
  const over = size > DESIGN_LIMIT;
  const dirty = saved !== null && text.trim() !== saved.text;

  const save = async () => {
    setPending(true);
    setError(null);
    try {
      const next = await cloud.saveDesign(projectId, text);
      setSaved(next);
      setText(next.text);
      onSaved();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Section
      title="Design rules"
      description="Your product's DESIGN.md: page structure, when to use which patterns, empty states, voice. Everything Intent UI builds follows it. Headings marked (rules) always apply; the rest are preferences a user's request can override."
    >
      {saved && !saved.text && !text && (
        <div>
          <Button size="sm" onClick={() => setText(DESIGN_TEMPLATE)}>
            Start from a template
          </Button>
        </div>
      )}
      <InputArea
        label="Design rules (Markdown)"
        className="font-mono text-sm"
        autoResize
        minRows={10}
        maxRows={28}
        value={text}
        onValueChange={setText}
        placeholder="# Design rules"
        error={over ? `Too long: keep it under ${DESIGN_LIMIT.toLocaleString("en")} characters` : undefined}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className={`text-xs ${over ? "text-kumo-danger" : "text-kumo-subtle"}`}>
          {size.toLocaleString("en")} / {DESIGN_LIMIT.toLocaleString("en")} characters the model reads (comments and extra blank lines don't count)
          {saved?.updatedAt ? ` · saved ${when(saved.updatedAt)}` : ""}
        </span>
        <div className="ml-auto flex items-center gap-2">
          {saved && saved.versions.length > 0 && (
            <Select
              aria-label="Restore an earlier version"
              placeholder="Earlier versions"
              value={null}
              onValueChange={(id) => {
                const version = saved.versions.find((candidate) => String(candidate.id) === id);
                if (version) setText(version.text);
              }}
              items={Object.fromEntries(saved.versions.map((version) => [String(version.id), `Saved ${when(version.savedAt)}`]))}
            />
          )}
          {dirty && (
            <Button size="sm" variant="ghost" onClick={() => setText(saved?.text ?? "")}>
              Discard
            </Button>
          )}
          <Button size="sm" variant="primary" loading={pending} disabled={!dirty || over} onClick={() => void save()}>
            Save
          </Button>
        </div>
      </div>
      {error && <Banner variant="error" description={error} />}
    </Section>
  );
}
