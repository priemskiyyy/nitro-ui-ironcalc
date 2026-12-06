import type { Summary } from "types/Summary";

/** The value `share` of the way through `sorted`, by nearest rank. */
const percentile = (sorted: number[], share: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;

/** The median and the 95th percentile of `values`. */
export const summarize = (values: number[]): Summary => {
  const sorted = values.toSorted((first, second) => first - second);
  return { median: percentile(sorted, 0.5), p95: percentile(sorted, 0.95) };
};
