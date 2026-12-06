import type { CellBlock, CellStyle, Workbook } from "nitro-ui-ironcalc";

import { PAGE_ROW_COUNT } from "constants/GRID";
import type { CellPage } from "types/CellPage";
import { parseCellBlock } from "utils/parseCellBlock";

/** What reading the pages on screen again found. */
export type Refresh = {
  changedCount: number;
  /** How long IronCalc took to read them, all together. */
  milliseconds: number;
};

/**
 * The cells of one sheet, read from IronCalc a page of rows at a time, as the grid scrolls to them. Rows count from 1,
 * and pages from 0: page 0 holds rows 1 to 32.
 */
export type CellCache = {
  /** Calls `listener` whenever `page` is read, and reads it, and the pages either side, if it hasn't yet. */
  subscribe: (page: number, listener: () => void) => () => void;
  getPage: (page: number) => CellPage | undefined;
  /** A style the cells read so far use, by its index. */
  style: (index: number) => CellStyle | undefined;
  /**
   * Reads the pages on screen again after a change, `columnCount` columns wide, and marks the cells whose text, colour
   * or style changed. Pages off screen are dropped, and read again when they're back.
   */
  refresh: (columnCount: number) => Promise<Refresh>;
};

export const pageOf = (row: number): number =>
  Math.floor((row - 1) / PAGE_ROW_COUNT);

export const createCellCache = (
  workbook: Workbook,
  sheet: number,
  initialColumnCount: number,
  onError: (error: unknown) => void
): CellCache => {
  let columnCount = initialColumnCount;
  let generation = 0;
  const pages = new Map<number, CellPage>();
  const reading = new Set<number>();
  const listeners = new Map<number, Set<() => void>>();
  const styles = new Map<number, CellStyle>();

  const notify = (page: number) => {
    for (const listener of [...(listeners.get(page) ?? [])]) {
      listener();
    }
  };

  const read = async (page: number): Promise<CellBlock> => {
    const block = parseCellBlock(
      await workbook.cells(
        sheet,
        page * PAGE_ROW_COUNT + 1,
        1,
        PAGE_ROW_COUNT,
        columnCount
      )
    );
    for (const style of block.styles) {
      styles.set(style.index, style);
    }
    return block;
  };

  const load = (page: number) => {
    if (page < 0 || pages.has(page) || reading.has(page)) {
      return;
    }
    reading.add(page);
    read(page)
      .then((block) => {
        pages.set(page, { ...block, changed: new Set(), generation });
        notify(page);
      })
      .catch(onError)
      .finally(() => {
        reading.delete(page);
      });
  };

  return {
    subscribe: (page, listener) => {
      const pageListeners = listeners.get(page) ?? new Set<() => void>();
      listeners.set(page, pageListeners);
      // Each subscription is its own, so the same function subscribed twice is unsubscribed once per call.
      const subscription = () => {
        listener();
      };
      pageListeners.add(subscription);
      load(page);
      load(page + 1);
      load(page - 1);
      return () => {
        pageListeners.delete(subscription);
        if (pageListeners.size === 0) {
          listeners.delete(page);
        }
      };
    },
    getPage: (page) => pages.get(page),
    style: (index) => styles.get(index),
    refresh: async (nextColumnCount) => {
      columnCount = nextColumnCount;
      generation += 1;
      for (const page of pages.keys()) {
        if (!listeners.has(page)) {
          pages.delete(page);
        }
      }
      const shown = [...listeners.keys()].filter((page) => page >= 0);
      const blocks = await Promise.all(shown.map(read));
      let changedCount = 0;
      let milliseconds = 0;
      shown.forEach((page, position) => {
        const block = blocks[position];
        if (block === undefined) {
          return;
        }
        const changed = changedCells(pages.get(page), block);
        changedCount += changed.size;
        milliseconds += block.milliseconds;
        pages.set(page, { ...block, changed, generation });
        notify(page);
      });
      return { changedCount, milliseconds };
    },
  };
};

/** The cells of `next` that show something other than they did in `previous`, by index. */
const changedCells = (
  previous: CellPage | undefined,
  next: CellBlock
): Set<number> => {
  // A page read for the first time, or now wider, has nothing to compare with cell by cell.
  if (previous === undefined || previous.columnCount !== next.columnCount) {
    return new Set();
  }
  return new Set(
    next.texts.flatMap((text, index) =>
      text !== previous.texts[index] ||
      next.colors[index] !== previous.colors[index] ||
      next.styleIndexes[index] !== previous.styleIndexes[index]
        ? [index]
        : []
    )
  );
};
