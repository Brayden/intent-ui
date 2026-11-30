import { Banner, Button, Input, Select } from "@cloudflare/kumo";
import { Plus, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { brandTokensIssue, KUMO_TOKENS } from "../../../shared/theme";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

type Row = { token: string; variable: string };

/** "--text-color-kumo-link" → "text: kumo-link", "--color-kumo-brand" → "kumo-brand". */
const label = (token: string) => (token.startsWith("--text-color-") ? `text: ${token.slice("--text-color-".length)}` : token.slice("--color-".length));
const ITEMS = Object.fromEntries(KUMO_TOKENS.map((token) => [token, label(token)]));

const rowsOf = (tokens: Record<string, string>): Row[] => Object.entries(tokens).map(([token, variable]) => ({ token, variable }));

/**
 * Brand tokens (ADR 0023): each row maps one of Kumo's tokens to a CSS variable the site already
 * defines, and Intent UI's UI uses the site's value for it.
 */
export function BrandTokensSection({ project, onSave }: { project: ProjectDetail; onSave: (tokens: Record<string, string>) => Promise<void> }) {
  const [rows, setRows] = useState<Row[]>(() => rowsOf(project.brandTokens));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mapping = Object.fromEntries(rows.filter((row) => row.token && row.variable.trim()).map((row) => [row.token, row.variable.trim()]));
  const problem = brandTokensIssue(mapping);
  const used = new Set(rows.map((row) => row.token));
  const dirty = JSON.stringify(mapping) !== JSON.stringify(project.brandTokens);

  const update = (index: number, change: Partial<Row>) => setRows((current) => current.map((row, i) => (i === index ? { ...row, ...change } : row)));
  const add = () => setRows((current) => [...current, { token: KUMO_TOKENS.find((token) => !used.has(token)) ?? "", variable: "" }]);
  const save = async () => {
    setPending(true);
    setError(null);
    try {
      await onSave(mapping);
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setPending(false);
    }
  };

  return (
    <Section
      title="Brand tokens"
      description="Make Intent UI use your site's colors: map a Kumo token to a CSS variable your site already defines. Your CSS keeps the values, so light and dark mode and per-customer themes follow it."
    >
      {rows.length > 0 && (
        <div className="flex flex-col gap-2">
          {rows.map((row, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Kumo token"
                className="min-w-56"
                value={row.token}
                onValueChange={(token: unknown) => update(index, { token: String(token) })}
                items={ITEMS}
              />
              <span aria-hidden className="text-kumo-subtle">→</span>
              <div className="min-w-56 flex-1">
                <Input
                  aria-label="Your CSS variable"
                  placeholder="--acme-purple"
                  className="w-full font-mono"
                  value={row.variable}
                  onChange={(event) => update(index, { variable: event.target.value })}
                />
              </div>
              <Button variant="ghost" size="sm" shape="square" icon={Trash} aria-label={`Remove ${label(row.token)}`} onClick={() => setRows((current) => current.filter((_, i) => i !== index))} />
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="secondary" size="sm" icon={Plus} onClick={add} disabled={used.size >= KUMO_TOKENS.length}>
          Add token
        </Button>
        <Button variant="primary" size="sm" aria-label="Save brand tokens" loading={pending} disabled={!dirty || !!problem} onClick={() => void save()}>
          Save
        </Button>
      </div>
      {problem && Object.keys(mapping).length > 0 && <p className="m-0 text-xs text-kumo-danger">{problem}</p>}
      <p className="m-0 text-xs text-kumo-subtle">
        Most sites start with <code>kumo-brand</code> (primary buttons, focus, accents), <code>text: kumo-link</code>, and the surfaces <code>kumo-base</code> and{" "}
        <code>kumo-canvas</code>. Applies to Intent UI's own UI only, after a page reload.
      </p>
      {error && <Banner variant="error" description={error} />}
    </Section>
  );
}
