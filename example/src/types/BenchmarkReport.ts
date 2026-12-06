import type { Summary } from "types/Summary";

/** What the benchmark measured, the times as IronCalc took them on its thread. */
export type BenchmarkReport = {
  /** How big the sample is, in bytes. */
  byteCount: number;
  opening: Summary;
  /** A change, and every formula worked out again after it. */
  recalculation: Summary;
  exporting: Summary;
  /** How big the exported file is, in bytes. */
  exportByteCount: number;
};
