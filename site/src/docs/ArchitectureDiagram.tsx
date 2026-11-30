/*
 * How the pieces fit: the host's React app with the SDK, the Worker with the server handler, its
 * storage, the model, and data. Drawn with Kumo's tokens so it follows the theme.
 */

type Box = { x: number; y: number; w: number; h: number; title: string; lines: string[]; accent?: boolean };

const BOXES: Box[] = [
  { x: 0, y: 0, w: 196, h: 118, title: "Your React app", lines: ["<IntentUIProvider>", "<GeneratedPage>", "your components"], accent: true },
  { x: 232, y: 0, w: 196, h: 118, title: "Your Worker", lines: ["createIntentUIHandler()", "/intent-ui/api/*", "your session → userId"], accent: true },
  { x: 464, y: 0, w: 176, h: 52, title: "Anthropic API", lines: [] },
  { x: 464, y: 66, w: 176, h: 52, title: "Data", lines: [] },
  { x: 0, y: 166, w: 196, h: 94, title: "Build plugin", lines: ["tags your JSX with", "data-iui-id"] },
  { x: 232, y: 166, w: 196, h: 94, title: "Durable Objects", lines: ["documents, changes,", "connections per user"] },
];

const NOTES = [
  { x: 552, y: 42, text: "generation only" },
  { x: 552, y: 108, text: "your tools, MCP" },
];

const ARROWS = [
  { d: "M196 59 H232", label: "", lx: 0, ly: 0, oneWay: false },
  { d: "M428 26 H464", label: "", lx: 0, ly: 0, oneWay: true },
  { d: "M428 92 H464", label: "", lx: 0, ly: 0, oneWay: false },
  { d: "M330 118 V166", label: "", lx: 0, ly: 0, oneWay: false },
  { d: "M98 166 V118", label: "build time", lx: 106, ly: 146, oneWay: true },
];

export function ArchitectureDiagram() {
  return (
    <figure className="m-0">
      <svg viewBox="-2 -2 644 266" role="img" aria-labelledby="arch-title" className="h-auto w-full text-kumo-default">
        <title id="arch-title">Your React app calls your Worker, which stores documents in Durable Objects and calls the model and your data</title>
        <defs>
          <marker id="arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0 L10 5 L0 10 z" className="fill-current text-kumo-subtle" />
          </marker>
        </defs>
        {ARROWS.map((arrow) => (
          <g key={arrow.d}>
            <path d={arrow.d} className="stroke-current text-kumo-subtle" strokeWidth={1.5} fill="none" markerEnd="url(#arch-arrow)" markerStart={arrow.oneWay ? undefined : "url(#arch-arrow)"} />
            {arrow.label && (
              <text x={arrow.lx} y={arrow.ly} className="fill-current text-[12px] text-kumo-subtle">
                {arrow.label}
              </text>
            )}
          </g>
        ))}
        {BOXES.map((box) => (
          <g key={box.title}>
            <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={10} className={box.accent ? "fill-kumo-base stroke-kumo-brand" : "fill-kumo-base stroke-kumo-line"} strokeWidth={1.5} />
            <text x={box.x + 14} y={box.y + (box.lines.length > 0 ? 28 : 24)} className="fill-current text-[15px] font-semibold text-kumo-strong">
              {box.title}
            </text>
            {box.lines.map((line, index) => (
              <text key={line} x={box.x + 14} y={box.y + 54 + index * 22} className="fill-current font-mono text-[12.5px] text-kumo-subtle">
                {line}
              </text>
            ))}
          </g>
        ))}
        {NOTES.map((note) => (
          <text key={note.text} x={note.x} y={note.y} textAnchor="middle" className="fill-current text-[12px] text-kumo-subtle">
            {note.text}
          </text>
        ))}
      </svg>
    </figure>
  );
}
