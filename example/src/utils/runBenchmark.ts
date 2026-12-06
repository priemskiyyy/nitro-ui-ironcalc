import { IronCalc } from "nitro-ui-ironcalc";

import { BENCHMARK } from "constants/BENCHMARK";
import type { BenchmarkReport } from "types/BenchmarkReport";
import { summarize } from "utils/summarize";

/** Runs `run` `count` times, each once the one before is done, so none waits behind another on IronCalc's thread. */
const repeat = async <Result>(
  count: number,
  run: (index: number) => Promise<Result>
): Promise<Result[]> => {
  const results: Result[] = [];
  for (let index = 0; index < count; index += 1) {
    results.push(await run(index));
  }
  return results;
};

/**
 * Opens the sales sample `OPENS` times, then, in a copy of its own, changes the first sale's units `EDITS` times and
 * exports it `EXPORTS` times. The workbook on screen isn't touched.
 */
export const runBenchmark = async (): Promise<BenchmarkReport> => {
  const path = IronCalc.bundledFile(`samples/${BENCHMARK.FILE_NAME}`);
  const openings = await repeat(BENCHMARK.OPENS, async () => {
    const opened = await IronCalc.openWorkbook(path);
    return opened.state.milliseconds;
  });
  const { workbook, byteCount } = await IronCalc.openWorkbook(path);
  const recalculations = await repeat(BENCHMARK.EDITS, async (index) => {
    const state = await workbook.setInput(
      BENCHMARK.SHEET,
      BENCHMARK.ROW,
      BENCHMARK.COLUMN,
      (index + 1).toString()
    );
    return state.milliseconds;
  });
  const exports = await repeat(BENCHMARK.EXPORTS, () =>
    workbook.exportXlsx("benchmark.xlsx")
  );
  return {
    byteCount,
    opening: summarize(openings),
    recalculation: summarize(recalculations),
    exporting: summarize(exports.map((file) => file.milliseconds)),
    exportByteCount: exports.at(-1)?.byteCount ?? 0,
  };
};
