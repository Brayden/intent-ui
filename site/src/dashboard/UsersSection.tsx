import { Banner, Button, ClipboardText, Switch } from "@cloudflare/kumo";
import { useState } from "react";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

/** Who users are: anonymous per browser, or named by tokens your backend signs with the secret key. */
export function UsersSection({ project, onAnonymous, onRotate }: { project: ProjectDetail; onAnonymous: (on: boolean) => void; onRotate: () => Promise<string> }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const rotate = async () => {
    setPending(true);
    try {
      setSecret(await onRotate());
    } finally {
      setPending(false);
    }
  };
  return (
    <Section
      title="Users"
      description="Each user gets their own pages and changes. Without a token, a user is anonymous: one per browser."
    >
      <Switch
        label="Allow anonymous users"
        checked={project.allowAnonymous}
        onCheckedChange={(on: boolean) => onAnonymous(on)}
      />
      <div className="flex flex-col gap-2 border-t border-kumo-hairline pt-4">
        <p className="m-0 text-sm font-medium text-kumo-strong">Secret key</p>
        <p className="m-0 text-sm text-kumo-subtle">
          For signed-in users: your server signs a user token with it (<code>createUserToken</code> from <code>@intent-ui/server/token</code>), and the provider's{" "}
          <code>getToken</code> passes it. Keep it on your server, never in the browser.
        </p>
        {secret && (
          <>
            <Banner variant="alert" title="Copy your secret key now" description="It won't be shown again. Store it as a secret on your server." />
            <ClipboardText text={secret} />
          </>
        )}
        <div className="flex items-center gap-3">
          <Button size="sm" loading={pending} onClick={() => void rotate()}>
            {project.secretCreatedAt ? "Roll secret key" : "Create secret key"}
          </Button>
          {project.secretCreatedAt && <span className="text-xs text-kumo-subtle">Created {new Date(project.secretCreatedAt).toLocaleString()}. Rolling it signs everyone out of Intent UI until your server uses the new one.</span>}
        </div>
      </div>
    </Section>
  );
}
