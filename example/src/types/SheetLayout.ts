import type { ColumnSpan } from "types/ColumnSpan";

/** Where a sheet's columns sit on screen, in points, and how far its rows go. */
export type SheetLayout = {
  rowNumberWidth: number;
  /** The frozen columns, which stay put beside the row numbers as the sheet scrolls sideways. */
  frozenColumns: ColumnSpan[];
  scrollingColumns: ColumnSpan[];
  /** The width of the row numbers and the frozen columns together. */
  pinnedWidth: number;
  width: number;
  frozenRows: number;
  /** The last row shown: the sheet's last, and spare rows past it to type into. */
  lastRow: number;
  /** The columns read from IronCalc: the sheet's, and spare ones past them. */
  columnCount: number;
};
