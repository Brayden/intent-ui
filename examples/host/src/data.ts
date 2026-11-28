/** The example's own data: what its pages show and its tools return. */
export type Worker = { name: string; status: "Healthy" | "Degraded"; requests: number; errors: number; deployedAt: string };

export const WORKERS: Worker[] = [
  { name: "api-gateway", status: "Healthy", requests: 820_000, errors: 12, deployedAt: "2026-11-24T16:02:00Z" },
  { name: "image-resizer", status: "Healthy", requests: 301_000, errors: 3, deployedAt: "2026-11-19T09:40:00Z" },
  { name: "cron-cleanup", status: "Degraded", requests: 1_400, errors: 290, deployedAt: "2026-11-26T22:15:00Z" },
  { name: "auth", status: "Healthy", requests: 96_000, errors: 7, deployedAt: "2026-11-12T13:30:00Z" },
];
