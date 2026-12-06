import type { BenchmarkReport } from "types/BenchmarkReport";

export type BenchmarkState =
  | { status: "IDLE" }
  | { status: "RUNNING" }
  | { status: "DONE"; report: BenchmarkReport }
  | { status: "FAILED"; message: string };
