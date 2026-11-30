import { CodeHighlighted, ShikiProvider } from "@cloudflare/kumo/code";
import type { ProjectDetail } from "./api";
import { SITE_URL } from "../config";
import { Section } from "./Section";


/** The code to add, with this project's key filled in. */
export function InstallSection({ project }: { project: ProjectDetail }) {
  const key = project.keys.find((candidate) => !candidate.revokedAt)?.key ?? "pk_live_…";
  const apiUrl = window.location.origin === SITE_URL ? "" : `\n  apiUrl="${window.location.origin}"`;
  const code = `// npm install @intent-ui/react @cloudflare/kumo @phosphor-icons/react
// npm install -D @intent-ui/build-plugin
// vite.config.ts: plugins: [intentUI(), react()]
import { IntentUIProvider } from "@intent-ui/react";
import "@intent-ui/react/styles.css";

<IntentUIProvider
  publishableKey="${key}"${apiUrl}
>
  <App />
</IntentUIProvider>`;
  return (
    <Section title="Add it to your app" description="That's the whole setup in your app: no Worker or Durable Objects. Add your Anthropic key below, then right-click anything in your app to try it.">
      <ShikiProvider engine="javascript" languages={["tsx"]}>
        <CodeHighlighted code={code} lang="tsx" showCopyButton />
      </ShikiProvider>
    </Section>
  );
}
