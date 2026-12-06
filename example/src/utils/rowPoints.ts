import { DEFAULT_ROW_HEIGHT, ROW_SCALE } from "constants/GRID";
import type { CellPage } from "types/CellPage";

/** How tall `row` is on screen: its height in the file, scaled for a phone, or Excel's default until it's read. */
export const rowPoints = (page: CellPage | undefined, row: number): number =>
  Math.round(
    (page?.rowHeights[row - page.firstRow] ?? DEFAULT_ROW_HEIGHT) * ROW_SCALE
  );
