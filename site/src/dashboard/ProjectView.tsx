import { Banner, Empty, Loader, Tabs } from "@cloudflare/kumo";
import { useState } from "react";
import { ArrowLeft } from "@phosphor-icons/react";
import { onInternalClick } from "../router";
import { BrandTokensSection } from "./BrandTokensSection";
import { DataSection } from "./DataSection";
import { DesignSection } from "./DesignSection";
import { InstallSection } from "./InstallSection";
import { KeysSection } from "./KeysSection";
import { ModelSection } from "./ModelSection";
import { OriginsSection } from "./OriginsSection";
import { ProjectTitle } from "./ProjectTitle";
import { UsageSection } from "./UsageSection";
import { UsersSection } from "./UsersSection";
import { useProject } from "./useProject";

type Tab = "overview" | "design";

/** The tab in the URL (`?tab=design`), so it survives a reload and can be linked to. */
function useTab(): [Tab, (tab: Tab) => void] {
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(window.location.search).get("tab") === "design" ? "design" : "overview"));
  const change = (next: Tab) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  };
  return [tab, change];
}

/**
 * A project. Overview: how to install it, its model, origins, data, keys, users and usage.
 * Design: how what it generates looks (brand tokens, design rules).
 */
export function ProjectView({ id }: { id: string }) {
  const { project, error, actions } = useProject(id);
  const [tab, setTab] = useTab();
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
        <ProjectTitle name={project.name} onRename={actions.rename} />
        <p className="m-0 font-mono text-xs text-kumo-subtle">{project.id}</p>
      </div>
      {error && <Banner variant="error" description={error} />}
      {!project.anthropicKey && (
        <Banner variant="alert" title="Add your Anthropic API key" description="Pages and changes can't be generated until this project has one. Everything else works." />
      )}
      <Tabs
        variant="underline"
        value={tab}
        onValueChange={(value: string) => setTab(value === "design" ? "design" : "overview")}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "design", label: "Design" },
        ]}
      />
      {tab === "overview" ? (
        <>
          <InstallSection project={project} />
          <ModelSection
            project={project}
            onSaveKey={actions.setAnthropicKey}
            onRemoveKey={actions.removeAnthropicKey}
            onSaveGeneration={actions.setGeneration}
          />
          <OriginsSection project={project} onSave={actions.setOrigins} />
          <DataSection project={project} onChange={(connections) => void actions.setConnections(connections)} />
          <KeysSection project={project} onCreate={() => void actions.createKey()} onRevoke={(keyId) => void actions.revokeKey(keyId)} />
          <UsersSection project={project} onAnonymous={(on) => void actions.setAnonymous(on)} onRotate={actions.rotateSecret} />
          <UsageSection project={project} />
        </>
      ) : (
        <>
          <BrandTokensSection project={project} onSave={actions.setBrandTokens} />
          <DesignSection projectId={project.id} onSaved={actions.reload} />
        </>
      )}
    </div>
  );
}
