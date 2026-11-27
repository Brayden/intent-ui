import { Banner, Empty, Loader } from "@cloudflare/kumo";
import { ArrowLeft } from "@phosphor-icons/react";
import { onInternalClick } from "../router";
import { InstallSection } from "./InstallSection";
import { KeysSection } from "./KeysSection";
import { ModelSection } from "./ModelSection";
import { OriginsSection } from "./OriginsSection";
import { UsageSection } from "./UsageSection";
import { UsersSection } from "./UsersSection";
import { useProject } from "./useProject";

/** A project: how to install it, its keys, origins, users and usage. */
export function ProjectView({ id }: { id: string }) {
  const { project, error, actions } = useProject(id);
  if (error && !project) return <Empty title="Couldn't load this project" description={error} />;
  if (!project) {
    return (
      <div className="flex justify-center py-24">
        <Loader />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <a href="/dashboard" onClick={onInternalClick} className="inline-flex items-center gap-1 self-start text-sm text-kumo-subtle no-underline hover:text-kumo-default">
          <ArrowLeft size={14} aria-hidden /> Projects
        </a>
        <h1 className="m-0 text-2xl font-semibold text-kumo-strong">{project.name}</h1>
        <p className="m-0 font-mono text-xs text-kumo-subtle">{project.id}</p>
      </div>
      {error && <Banner variant="error" description={error} />}
      {!project.anthropicKey && (
        <Banner variant="alert" title="Add your Anthropic API key" description="Pages and changes can't be generated until this project has one. Everything else works." />
      )}
      <InstallSection project={project} />
      <ModelSection
        project={project}
        onSaveKey={actions.setAnthropicKey}
        onRemoveKey={actions.removeAnthropicKey}
        onSaveGeneration={actions.setGeneration}
      />
      <OriginsSection project={project} onSave={actions.setOrigins} />
      <KeysSection project={project} onCreate={() => void actions.createKey()} onRevoke={(keyId) => void actions.revokeKey(keyId)} />
      <UsersSection project={project} onAnonymous={(on) => void actions.setAnonymous(on)} onRotate={actions.rotateSecret} />
      <UsageSection project={project} />
    </div>
  );
}
