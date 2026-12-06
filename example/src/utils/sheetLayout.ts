import type { SheetSummary } from "nitro-ui-ironcalc";

import {
  COLUMN_MARGIN,
  DEFAULT_COLUMN_WIDTH,
  POINTS_PER_CHARACTER,
  SPARE_COLUMNS,
  SPARE_ROWS,
} from "constants/GRID";
import type { ColumnSpan } from "types/ColumnSpan";
import type { SheetLayout } from "types/SheetLayout";

/** Points for each digit of the row numbers, and around them. */
const ROW_NUMBER_DIGIT = 8;
const ROW_NUMBER_MARGIN = 14;

/** Lays a sheet out: its columns at the widths the file gives them, scaled for a phone, and spare ones after. */
export const sheetLayout = (sheet: SheetSummary): SheetLayout => {
  const lastRow = sheet.rowCount + SPARE_ROWS;
  const rowNumberWidth =
    ROW_NUMBER_MARGIN + lastRow.toString().length * ROW_NUMBER_DIGIT;
  const widths = [
    ...sheet.columnWidths,
    ...Array.from({ length: SPARE_COLUMNS }, () => DEFAULT_COLUMN_WIDTH),
  ];
  let x = rowNumberWidth;
  const columns = widths.map((width, index): ColumnSpan => {
    // A hidden column has no width, and stays hidden.
    const points =
      width === 0
        ? 0
        : Math.round(width * POINTS_PER_CHARACTER + COLUMN_MARGIN);
    const span = { column: index + 1, x, width: points };
    x += points;
    return span;
  });
  const shown = (span: ColumnSpan) => span.width > 0;
  const frozenColumns = columns.slice(0, sheet.frozenColumns).filter(shown);
  return {
    rowNumberWidth,
    frozenColumns,
    scrollingColumns: columns.slice(sheet.frozenColumns).filter(shown),
    pinnedWidth: frozenColumns.reduce(
      (width, span) => width + span.width,
      rowNumberWidth
    ),
    width: x,
    frozenRows: sheet.frozenRows,
    lastRow,
    columnCount: widths.length,
  };
};
