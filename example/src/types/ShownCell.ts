import type { CellKind, CellStyle } from "nitro-ui-ironcalc";

/** A cell as the grid shows it, from the page it was read in. */
export type ShownCell = {
  text: string;
  kind: CellKind;
  style: CellStyle | undefined;
  /** The colour the number format gives, such as red for negatives, or 0 for none. */
  formatColor: number;
  /** The change that last changed what the cell shows, while it's highlighted, so each change flashes anew. */
  changeGeneration: number | undefined;
};
