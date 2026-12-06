/** What happened last, for the line under the grid: how long IronCalc took, or why it failed. */
export type Status =
  | { type: "OPENED"; milliseconds: number; byteCount: number }
  | {
      type: "RECALCULATED";
      milliseconds: number;
      readMilliseconds: number;
      changedCount: number;
    }
  | { type: "EXPORTED"; milliseconds: number; byteCount: number }
  | { type: "FAILED"; message: string };
