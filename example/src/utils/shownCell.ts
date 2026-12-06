import type { CellPage } from "types/CellPage";
import type { ShownCell } from "types/ShownCell";
import type { CellCache } from "utils/createCellCache";

/** The cell at `row` and `column` in `page`, or an empty one while the page is still being read. */
export const shownCell = (
  cache: CellCache,
  page: CellPage | undefined,
  row: number,
  column: number
): ShownCell => {
  const index =
    page === undefined
      ? -1
      : (row - page.firstRow) * page.columnCount + column - 1;
  return {
    text: page?.texts[index] ?? "",
    kind: page?.kinds[index] ?? "EMPTY",
    style: cache.style(page?.styleIndexes[index] ?? 0),
    formatColor: page?.colors[index] ?? 0,
    changeGeneration:
      page?.changed.has(index) === true ? page.generation : undefined,
  };
};
