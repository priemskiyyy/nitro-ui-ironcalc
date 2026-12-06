import type { CellBlock } from "nitro-ui-ironcalc";

/** A block of rows the grid shows, and which of its cells the last change made show something else. */
export type CellPage = CellBlock & {
  /** Indexes into the block's arrays. */
  changed: Set<number>;
  /** Counts changes up, so a cell that changes twice in a row flashes twice. */
  generation: number;
};
