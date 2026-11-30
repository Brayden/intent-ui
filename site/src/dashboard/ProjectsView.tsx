import { Banner, Button, Input, Loader } from "@cloudflare/kumo";
import { ArrowRight, Plus } from "@phosphor-icons/react";
import { useEffect, useState, type FormEvent } from "react";
import { navigate, onInternalClick } from "../router";
import { cloud, type Project } from "./api";

/** The account's projects, and a form for a new one. */
export function ProjectsView() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    cloud.projects().then(setProjects, (cause: Error) => setError(cause.message));
  }, []);

  const create = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const project = await cloud.createProject(name);
      navigate(`/dashboard/projects/${project.id}`);
    } catch (cause) {
      setError((cause as Error).message);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <h1 className="m-0 text-2xl font-semibold text-kumo-strong">Projects</h1>
      <p className="m-0 text-kumo-subtle">A project is one app: its keys, allowed origins, users and usage.</p>
      {error && <Banner variant="error" description={error} />}
      {!projects ? (
        <Loader />
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {projects.map((project) => (
            <li key={project.id}>
              <a
                href={`/dashboard/projects/${project.id}`}
                onClick={onInternalClick}
                className="flex items-center justify-between gap-3 rounded-lg border border-kumo-line bg-kumo-base px-4 py-3 no-underline hover:border-kumo-brand"
              >
                <span className="flex flex-col">
                  <span className="font-medium text-kumo-strong">{project.name}</span>
                  <span className="text-xs text-kumo-subtle">
                    {project.keys.filter((key) => !key.revokedAt).length} active key(s) · {project.allowedOrigins.length} allowed origin(s)
                  </span>
                </span>
                <ArrowRight size={16} className="text-kumo-subtle" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={(event) => void create(event)} className="flex gap-2">
        <div className="min-w-0 flex-1">
          <Input aria-label="New project name" placeholder="New project name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <Button type="submit" icon={Plus} disabled={!name.trim()}>
          Create project
        </Button>
      </form>
    </div>
  );
}
