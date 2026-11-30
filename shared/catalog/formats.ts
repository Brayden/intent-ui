/** How a value is displayed. Shared by catalog schemas and the renderer's formatter. */
/**
 * `count` shows a list's length (e.g. how many rows are selected). `percent` takes a ratio (0.42 →
 * 42%), `currency` is USD, `bytes` scales to KB/MB/GB, `duration` takes milliseconds (1500 → 1.5 s),
 * `datetime` shows date and time.
 */
export const VALUE_FORMATS = ["text", "number", "compact", "percent", "currency", "bytes", "duration", "date", "datetime", "relative", "count"] as const;
export type ValueFormat = (typeof VALUE_FORMATS)[number];
