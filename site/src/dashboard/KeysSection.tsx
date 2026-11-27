import { Badge, Button, ClipboardText } from "@cloudflare/kumo";
import { Plus } from "@phosphor-icons/react";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

/** Publishable keys: safe in the browser, limited to the project's allowed origins. */
export function KeysSection({ project, onCreate, onRevoke }: { project: ProjectDetail; onCreate: () => void; onRevoke: (keyId: string) => void }) {
  const live = project.keys.filter((key) => !key.revokedAt);
  const revoked = project.keys.filter((key) => key.revokedAt);
  return (
    <Section
      title="Publishable keys"
      description="Pass one to the provider. It's safe in your front-end code: it only works from your allowed origins, and users still need a token if you require one."
      actions={
        <Button size="sm" icon={Plus} onClick={onCreate}>
          New key
        </Button>
      }
    >
      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {live.map((key) => (
          <li key={key.id} className="flex flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <ClipboardText text={key.key} />
            </div>
            <span className="text-xs text-kumo-subtle">Created {new Date(key.createdAt).toLocaleDateString()}</span>
            <Button size="sm" variant="secondary-destructive" onClick={() => onRevoke(key.id)}>
              Revoke
            </Button>
          </li>
        ))}
        {live.length === 0 && <li className="text-sm text-kumo-subtle">No active keys. Create one to use the managed API.</li>}
      </ul>
      {revoked.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {revoked.map((key) => (
            <Badge key={key.id} variant="neutral">
              {key.key.slice(0, 14)}… revoked
            </Badge>
          ))}
        </div>
      )}
    </Section>
  );
}
