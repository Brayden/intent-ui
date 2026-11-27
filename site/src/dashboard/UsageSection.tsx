import { Meter } from "@cloudflare/kumo";
import type { ProjectDetail } from "./api";
import { Section } from "./Section";

const compact = new Intl.NumberFormat(undefined, { notation: "compact" });

/** Today's generations against the limit, and the last 30 days. */
export function UsageSection({ project }: { project: ProjectDetail }) {
  const today = new Date().toISOString().slice(0, 10);
  const used = project.usage.find((day) => day.day === today)?.generations ?? 0;
  return (
    <Section title="Usage" description="Model-backed requests (building pages, changes, first clicks on intents), on your Anthropic key. Loading and refreshing pages don't call the model. Resets at midnight UTC.">
      <Meter label="Generations today" value={used} max={project.dailyGenerationLimit} customValue={`${used} / ${project.dailyGenerationLimit}`} />
      {project.usage.length > 0 ? (
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-kumo-subtle">
            <tr>
              <th className="py-1 font-medium">Day</th>
              <th className="py-1 text-right font-medium">Generations</th>
              <th className="py-1 text-right font-medium">Input tokens</th>
              <th className="py-1 text-right font-medium">Output tokens</th>
            </tr>
          </thead>
          <tbody>
            {project.usage.map((day) => (
              <tr key={day.day} className="border-t border-kumo-hairline">
                <td className="py-1.5">{day.day}</td>
                <td className="py-1.5 text-right tabular-nums">{day.generations}</td>
                <td className="py-1.5 text-right tabular-nums">{compact.format(day.inputTokens)}</td>
                <td className="py-1.5 text-right tabular-nums">{compact.format(day.outputTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="m-0 text-sm text-kumo-subtle">No usage yet.</p>
      )}
    </Section>
  );
}
