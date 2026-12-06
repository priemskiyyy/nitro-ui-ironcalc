import { describe, expect, it } from "nitro-ui-harness";
import type { CellKind, CellStyle } from "nitro-ui-ironcalc";

import type { CellPage } from "types/CellPage";
import type { ColumnSpan } from "types/ColumnSpan";
import type { CellCache } from "utils/createCellCache";
import { textSpills } from "utils/textSpills";

const WRAPPING_STYLE = 1;

const BORDERLESS = { color: 0, width: 0 };

const STYLES = new Map<number, CellStyle>([
  [
    WRAPPING_STYLE,
    {
      index: WRAPPING_STYLE,
      fontSize: 11,
      isBold: false,
      isItalic: false,
      isUnderlined: false,
      isStruckThrough: false,
      wrapsText: true,
      horizontal: "GENERAL",
      vertical: "BOTTOM",
      top: BORDERLESS,
      right: BORDERLESS,
      bottom: BORDERLESS,
      left: BORDERLESS,
    },
  ],
]);

const CACHE: CellCache = {
  subscribe: () => () => undefined,
  getPage: () => undefined,
  style: (index) => STYLES.get(index),
  refresh: () => Promise.resolve({ changedCount: 0, milliseconds: 0 }),
};

/** Five columns of 50 points, side by side after 30 points of row numbers. */
const SPANS: ColumnSpan[] = [1, 2, 3, 4, 5].map((column) => ({
  column,
  x: 30 + (column - 1) * 50,
  width: 50,
}));

const LONG_TEXT = "A heading far too long for one narrow column";

type TestCell = { text: string; kind: CellKind; style?: number };

const EMPTY: TestCell = { text: "", kind: "EMPTY" };

/** A page holding one row, row 1, of the cells given. */
const rowOf = (cells: TestCell[]): CellPage => ({
  sheet: 0,
  firstRow: 1,
  firstColumn: 1,
  rowCount: 1,
  columnCount: cells.length,
  texts: cells.map((cell) => cell.text),
  kinds: cells.map((cell) => cell.kind),
  styleIndexes: cells.map((cell) => cell.style ?? 0),
  styles: [],
  colors: cells.map(() => 0),
  rowHeights: [15],
  milliseconds: 0,
  changed: new Set(),
  generation: 0,
});

describe("textSpills", () => {
  it("runs long text on over the empty cells to its right, and stops at one that isn't empty", () => {
    const page = rowOf([
      { text: LONG_TEXT, kind: "TEXT" },
      EMPTY,
      EMPTY,
      { text: "7", kind: "NUMBER" },
      EMPTY,
    ]);

    expect(textSpills(CACHE, page, 1, SPANS)).toEqual([
      { column: 1, x: 30, width: 150 },
    ]);
  });

  it("runs text only as far as it needs", () => {
    const page = rowOf([
      { text: "Phone bills", kind: "TEXT" },
      EMPTY,
      EMPTY,
      EMPTY,
      EMPTY,
    ]);

    expect(textSpills(CACHE, page, 1, SPANS)).toEqual([
      { column: 1, x: 30, width: 100 },
    ]);
  });

  it("leaves text that fits, numbers, wrapped text and a row still being read where they are", () => {
    const page = rowOf([
      { text: "Rent", kind: "TEXT" },
      EMPTY,
      { text: "1234567890123456789", kind: "NUMBER" },
      EMPTY,
      { text: LONG_TEXT, kind: "TEXT", style: WRAPPING_STYLE },
    ]);

    expect(textSpills(CACHE, page, 1, SPANS)).toEqual([]);
    expect(textSpills(CACHE, undefined, 1, SPANS)).toEqual([]);
  });
});
