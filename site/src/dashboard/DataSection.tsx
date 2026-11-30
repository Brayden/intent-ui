import { Switch } from "@cloudflare/kumo";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

/** What generated UI may read: the site's own tools only, or also connections users add and the web. */
export function DataSection({ project, onChange }: { project: ProjectDetail; onChange: (connections: "all" | "page") => void }) {
  return (
    <Section
      title="Data"
      description="Generated UI reads data through tools. Your site can expose its own in the browser (WebMCP, or the provider's tools prop): they run with your users' own session, so nothing to configure."
    >
      <Switch
        label="Only use this site's own tools"
        checked={project.connections === "page"}
        onCheckedChange={(on: boolean) => onChange(on ? "page" : "all")}
      />
      <p className="m-0 text-xs text-kumo-subtle">
        {project.connections === "page"
          ? "Users can't add outside connections (GitHub, Linear, …), and web search and fetching are off. Enforced by the API, not just hidden."
          : "Users can also connect their own services (GitHub, Linear, …), and generation can search and fetch the web."}
      </p>
    </Section>
  );
}
