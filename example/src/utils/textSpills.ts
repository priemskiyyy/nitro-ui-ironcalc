import { CELL_PADDING } from "constants/GRID";
import type { CellPage } from "types/CellPage";
import type { ColumnSpan } from "types/ColumnSpan";
import type { ShownCell } from "types/ShownCell";
import { cellFontSize } from "utils/cellFontSize";
import { cellTextAlignment } from "utils/cellTextAlignment";
import type { CellCache } from "utils/createCellCache";
import { shownCell } from "utils/shownCell";

/** How far across an average letter goes, as a share of the font's size, on the generous side. */
const LETTER_WIDTH = 0.6;
const BOLD_LETTER_WIDTH = 0.66;

/** Text Excel lets run on into empty cells: left-aligned text on one line. Numbers show #### instead. */
const isSpilling = (cell: ShownCell): boolean =>
  cell.kind === "TEXT" &&
  cell.style?.wrapsText !== true &&
  cellTextAlignment(cell) === "start";

// NitroUI 0.3 can't measure text, so the width is guessed from the letter count, generously, since a guess that's too
// wide only runs over an empty cell.
const guessedWidth = (cell: ShownCell): number =>
  cell.text.length *
  cellFontSize(cell.style) *
  (cell.style?.isBold === true ? BOLD_LETTER_WIDTH : LETTER_WIDTH);

/**
 * The cells of `row` among `spans` whose text is too long for its column and runs on over the empty cells to its
 * right, as Excel draws it, each with the width it runs to.
 */
export const textSpills = (
  cache: CellCache,
  page: CellPage | undefined,
  row: number,
  spans: ColumnSpan[]
): ColumnSpan[] =>
  spans.flatMap((span, position) => {
    const cell = shownCell(cache, page, row, span.column);
    if (!isSpilling(cell)) {
      return [];
    }
    const needed = guessedWidth(cell) + 2 * CELL_PADDING;
    let width = span.width;
    for (const next of spans.slice(position + 1)) {
      if (
        width >= needed ||
        shownCell(cache, page, row, next.column).kind !== "EMPTY"
      ) {
        break;
      }
      width += next.width;
    }
    return width > span.width ? [{ ...span, width }] : [];
  });
