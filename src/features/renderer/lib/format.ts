import type { ValueFormat } from "../../../../shared/catalog";

/** Placeholder for unknown values. Unknown is never rendered as zero (RFC 0002 §5.6). */
export const UNKNOWN = "—";

const compact = new Intl.NumberFormat(undefined, { notation: "compact" });
const plain = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const currency = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
const BYTE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

function formatBytes(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (Math.abs(value) >= 1000 && unit < BYTE_UNITS.length - 1) {
    value /= 1000;
    unit++;
  }
  return `${unit === 0 ? value : value.toFixed(value < 10 ? 1 : 0)} ${BYTE_UNITS[unit]}`;
}

function formatDuration(ms: number): string {
  if (Math.abs(ms) < 1000) return `${Math.round(ms)} ms`;
  if (Math.abs(ms) < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`;
  if (Math.abs(ms) < 3_600_000) return `${Math.round(ms / 60_000)} min`;
  return `${(ms / 3_600_000).toFixed(1)} h`;
}

function formatNumber(value: number, format: ValueFormat): string {
  switch (format) {
    case "compact":
      return compact.format(value);
    case "percent":
      return percent.format(value);
    case "currency":
      return currency.format(value);
    case "bytes":
      return formatBytes(value);
    case "duration":
      return formatDuration(value);
    default:
      return plain.format(value);
  }
}
const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

function formatRelative(date: Date): string {
  const minutes = Math.round((date.getTime() - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return relative.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return relative.format(hours, "hour");
  return relative.format(Math.round(hours / 24), "day");
}

function formatDate(date: Date, format: "date" | "datetime" | "relative"): string {
  if (format === "relative") return formatRelative(date);
  return format === "date" ? date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

/**
 * Formats a view-model value for display.
 * @param complete false when the value came from a truncated source; numbers become "N+".
 */
export function formatValue(value: unknown, format: ValueFormat = "text", complete = true): string {
  if (format === "count") return plain.format(Array.isArray(value) ? value.length : 0);
  if (value === null || value === undefined || value === "") return UNKNOWN;
  if (typeof value === "number") {
    if (format === "date" || format === "datetime" || format === "relative") return formatDate(new Date(value), format);
    const text = formatNumber(value, format);
    return complete ? text : `${text}+`;
  }
  if (format === "date" || format === "datetime" || format === "relative") {
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value);
    return formatDate(date, format);
  }
  if (typeof value === "string" && value.trim() !== "" && ["number", "compact", "percent", "currency", "bytes", "duration"].includes(format)) {
    const number = Number(value);
    if (Number.isFinite(number)) return formatNumber(number, format);
  }
  return String(value);
}
