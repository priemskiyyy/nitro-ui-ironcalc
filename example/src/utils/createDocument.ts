import {
  IronCalc,
  type OpenedWorkbook,
  type Workbook,
  type WorkbookState,
} from "nitro-ui-ironcalc";

import { SPARE_COLUMNS } from "constants/GRID";
import type { CellAddress } from "types/CellAddress";
import type { Drag } from "types/Drag";
import type { MutableValue } from "types/MutableValue";
import type { ObservableValue } from "types/ObservableValue";
import type { Status } from "types/Status";
import { type CellCache, createCellCache } from "utils/createCellCache";
import { createValue } from "utils/createValue";
import { messageOf } from "utils/messageOf";
import { parseWorkbookState } from "utils/parseWorkbookState";

/**
 * A workbook open in the app, and what the screen shows of it, as values its views read: each re-renders only when
 * what it reads changes.
 */
export type Document = {
  fileName: string;
  workbook: Workbook;
  state: ObservableValue<WorkbookState>;
  /** The sheet on screen, from 0. */
  sheet: ObservableValue<number>;
  selection: MutableValue<CellAddress>;
  status: ObservableValue<Status>;
  /** The cells of `sheet`, read as the grid scrolls. */
  cells: (sheet: number) => CellCache;
  showSheet: (sheet: number) => void;
  /** Puts `input` in the selected cell, as if it were typed there, and selects the cell below, as Excel does. */
  commit: (input: string) => Promise<void>;
  /**
   * Starts dragging the selected cell's value through many: undo takes the whole drag back at once. While IronCalc
   * works one value out, only the latest of those that come next waits for it.
   */
  startDrag: () => Drag;
  undo: () => Promise<void>;
  redo: () => Promise<void>;
  /** Saves the workbook as xlsx, and opens the share sheet with it. */
  share: () => Promise<void>;
};

const FIRST_CELL: CellAddress = { row: 1, column: 1 };

export const createDocument = (
  fileName: string,
  opened: OpenedWorkbook
): Document => {
  const { workbook } = opened;
  const initialState = parseWorkbookState(opened.state);
  const state = createValue(initialState);
  const sheet = createValue(
    Math.max(
      0,
      initialState.sheets.findIndex((summary) => !summary.isHidden)
    )
  );
  const selection = createValue(FIRST_CELL);
  const status = createValue<Status>({
    type: "OPENED",
    milliseconds: initialState.milliseconds,
    byteCount: opened.byteCount,
  });
  const caches = new Map<number, CellCache>();

  const fail = (error: unknown) => {
    status.set({ type: "FAILED", message: messageOf(error) });
  };

  const columnCountOf = (summaryState: WorkbookState, index: number) =>
    (summaryState.sheets[index]?.columnCount ?? 1) + SPARE_COLUMNS;

  const cells = (index: number) => {
    const known = caches.get(index);
    if (known !== undefined) {
      return known;
    }
    const cache = createCellCache(
      workbook,
      index,
      columnCountOf(state.get(), index),
      fail
    );
    caches.set(index, cache);
    return cache;
  };

  /** Shows what a change left: the workbook's new state, and the cells on screen read again. */
  const apply = async (changed: WorkbookState) => {
    const next = parseWorkbookState(changed);
    state.set(next);
    const refresh = await cells(sheet.get()).refresh(
      columnCountOf(next, sheet.get())
    );
    console.log(
      `IronCalc recalculated ${fileName} in ${next.milliseconds.toFixed(1)} ms, ` +
        `read the screen in ${refresh.milliseconds.toFixed(1)} ms, ${refresh.changedCount.toString()} cells changed`
    );
    status.set({
      type: "RECALCULATED",
      milliseconds: next.milliseconds,
      readMilliseconds: refresh.milliseconds,
      changedCount: refresh.changedCount,
    });
  };

  console.log(
    `IronCalc opened ${fileName}, ${opened.byteCount.toString()} bytes, in ${initialState.milliseconds.toFixed(1)} ms`
  );

  return {
    fileName,
    workbook,
    state,
    sheet,
    selection,
    status,
    cells,
    showSheet: (index) => {
      sheet.set(index);
      selection.set(FIRST_CELL);
    },
    commit: async (input) => {
      const { row, column } = selection.get();
      try {
        await apply(await workbook.setInput(sheet.get(), row, column, input));
        selection.set({ row: row + 1, column });
      } catch (error) {
        fail(error);
      }
    },
    startDrag: () => {
      const dragged = sheet.get();
      const { row, column } = selection.get();
      let hasPut = false;
      let isPutting = false;
      let waiting: string | undefined;

      const put = async (input: string): Promise<void> => {
        isPutting = true;
        try {
          const changed = hasPut
            ? await workbook.replaceLastInput(dragged, row, column, input)
            : await workbook.setInput(dragged, row, column, input);
          hasPut = true;
          await apply(changed);
        } catch (error) {
          fail(error);
        }
        isPutting = false;
        const next = waiting;
        waiting = undefined;
        if (next !== undefined) {
          await put(next);
        }
      };

      return {
        to: (input) => {
          if (isPutting) {
            waiting = input;
            return;
          }
          put(input).catch(fail);
        },
      };
    },
    undo: async () => {
      try {
        await apply(await workbook.undo());
      } catch (error) {
        fail(error);
      }
    },
    redo: async () => {
      try {
        await apply(await workbook.redo());
      } catch (error) {
        fail(error);
      }
    },
    share: async () => {
      try {
        const file = await workbook.exportXlsx(exportName(fileName));
        console.log(
          `IronCalc exported ${fileName}, ${file.byteCount.toString()} bytes, in ${file.milliseconds.toFixed(1)} ms`
        );
        status.set({
          type: "EXPORTED",
          milliseconds: file.milliseconds,
          byteCount: file.byteCount,
        });
        await IronCalc.share(file.path);
      } catch (error) {
        fail(error);
      }
    },
  };
};

/** The file's name, made a plain one ending in .xlsx, as `exportXlsx` takes. */
const exportName = (fileName: string): string => {
  const plain = fileName.replaceAll("/", "-").replace(/^\.+/, "");
  return plain.toLowerCase().endsWith(".xlsx") ? plain : `${plain}.xlsx`;
};
