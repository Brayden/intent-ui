import type { ReactNode } from "react";

/** A titled panel on the project page. */
export function Section({ title, description, actions, children }: { title: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-kumo-line bg-kumo-base p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-base font-semibold text-kumo-strong">{title}</h2>
          {description && <p className="m-0 text-sm text-kumo-subtle">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
