import { useState } from "react";

import type { BenchmarkState } from "types/BenchmarkState";
import { messageOf } from "utils/messageOf";
import { runBenchmark } from "utils/runBenchmark";

export type Benchmark = {
  state: BenchmarkState;
  /** Runs the benchmark, unless it's running already. */
  run: () => void;
  /** Hides the last report. */
  dismiss: () => void;
};

/** The in-app benchmark, for numbers from a Release build on a phone, where there's no profiler attached. */
export const useBenchmark = (): Benchmark => {
  const [state, setState] = useState<BenchmarkState>({ status: "IDLE" });

  const run = () => {
    if (state.status === "RUNNING") {
      return;
    }
    setState({ status: "RUNNING" });
    runBenchmark().then(
      (report) => {
        // One line to pick out of the device's log.
        console.log(`IRONCALC_BENCHMARK ${JSON.stringify(report)}`);
        setState({ status: "DONE", report });
      },
      (error: unknown) => {
        setState({ status: "FAILED", message: messageOf(error) });
      }
    );
  };

  const dismiss = () => {
    setState({ status: "IDLE" });
  };

  return { state, run, dismiss };
};
