import { Android, type HybridObject, iOS } from "nitro-core";

/** What a cell holds, which decides where its text sits when its style leaves that to Excel's General alignment. */
export type CellKind = "EMPTY" | "NUMBER" | "TEXT" | "BOOLEAN" | "ERROR";

/** Where a cell's text sits across it. GENERAL puts numbers right, text left, and truth values and errors centred. */
export type HorizontalAlignment = "GENERAL" | "LEFT" | "CENTER" | "RIGHT";

export type VerticalAlignment = "BOTTOM" | "CENTER" | "TOP";

/** One side of a cell's border. */
export type BorderLine = {
  /** 0xRRGGBBAA, as NitroUI takes colours. */
  color: number;
  /** In points, and 0 for no line. */
  width: number;
};

/** How cells with one of the workbook's styles look, with the theme's colours resolved. */
export type CellStyle = {
  /** The workbook's own number for the style, which `CellBlock.styleIndexes` refers to. */
  index: number;
  /** 0xRRGGBBAA, or none for the app's own text colour. */
  textColor?: number;
  /** 0xRRGGBBAA, or none for no fill. */
  fillColor?: number;
  /** In points, as the file has it: 11 for Excel's default. */
  fontSize: number;
  isBold: boolean;
  isItalic: boolean;
  isUnderlined: boolean;
  isStruckThrough: boolean;
  wrapsText: boolean;
  horizontal: HorizontalAlignment;
  vertical: VerticalAlignment;
  top: BorderLine;
  right: BorderLine;
  bottom: BorderLine;
  left: BorderLine;
};

/**
 * A block of a sheet's cells, row after row: the cell at row `firstRow + r` and column `firstColumn + c` is at index
 * `r * columnCount + c` of each array.
 */
export type CellBlock = {
  sheet: number;
  firstRow: number;
  firstColumn: number;
  rowCount: number;
  columnCount: number;
  /** Each cell's value as its number format writes it, such as "1,234.50 €", "28.3%" or "#DIV/0!". */
  texts: string[];
  kinds: CellKind[];
  /** Each cell's style, by `CellStyle.index`. */
  styleIndexes: number[];
  /** The styles of the block's cells, each once. */
  styles: CellStyle[];
  /** The colour each cell's number format gives it, such as red for negative amounts under `[Red]`, or 0 for none. */
  colors: number[];
  /** Each row's height, in points. */
  rowHeights: number[];
  /** How long IronCalc took to read the block. */
  milliseconds: number;
};

/** A sheet's name, how far its cells reach, and its frozen panes. Rows and columns count from 1, as in Excel. */
export type SheetSummary = {
  name: string;
  /** The last row and column that hold anything: a sheet with nothing in it reaches 1 by 1. */
  rowCount: number;
  columnCount: number;
  frozenRows: number;
  frozenColumns: number;
  isHidden: boolean;
  /** The widths of columns 1 to `columnCount`, in Excel's unit: how many digits fit across. Its default is 8.43. */
  columnWidths: number[];
};

/** What a workbook has after it opens, and after each change. */
export type WorkbookState = {
  sheets: SheetSummary[];
  canUndo: boolean;
  canRedo: boolean;
  /** How long IronCalc took: to open the file and work out its formulas, or to make the change and work them out. */
  milliseconds: number;
};

/** An xlsx file written to a temporary folder, ready to share. */
export type XlsxFile = {
  path: string;
  byteCount: number;
  /** How long IronCalc took to write it. */
  milliseconds: number;
};

/**
 * An Excel workbook, opened by `IronCalc.openWorkbook`, which lives on a thread of its own, away from the main thread
 * and JavaScript. Calls run there one at a time, in the order they're made, and resolve on the main thread.
 *
 * Sheets count from 0, and rows and columns from 1, as in Excel: A1 is row 1, column 1. IronCalc works out every
 * formula again after each change, rather than only those the change affects.
 */
@iOS({ language: "swift", implementation: { className: "HybridWorkbook" } })
@Android({
  language: "kotlin",
  implementation: { className: "HybridWorkbook" },
})
export declare class Workbook extends HybridObject {
  /**
   * The cells of `sheet` from `firstRow` and `firstColumn`, `rowCount` rows of `columnCount` cells. Cells past the
   * sheet's edge come back empty.
   *
   * @throws If a number isn't a whole number in range.
   */
  cells(
    sheet: number,
    firstRow: number,
    firstColumn: number,
    rowCount: number,
    columnCount: number
  ): Promise<CellBlock>;

  /**
   * What was typed in a cell: its formula, with its `=`, or its value as it would be typed again, such as "0.15" for
   * a cell that shows "15%". Empty for an empty cell.
   */
  input(sheet: number, row: number, column: number): Promise<string>;

  /**
   * Puts `input` in a cell as if it were typed there, and works out every formula again. A formula that doesn't parse
   * still goes in, and shows as an error, as in Excel.
   *
   * @throws If there's no such cell.
   */
  setInput(
    sheet: number,
    row: number,
    column: number,
    input: string
  ): Promise<WorkbookState>;

  /**
   * Takes back the last change and puts `input` in a cell in its place, then works out every formula once. Undo takes
   * both back as one change: for a value dragged through many, as a slider does, which `setInput` starts and this
   * carries on. With no change to take back, it's `setInput`.
   *
   * @throws If there's no such cell, leaving the workbook as it was.
   */
  replaceLastInput(
    sheet: number,
    row: number,
    column: number,
    input: string
  ): Promise<WorkbookState>;
  /** Takes back the last change, if there's one. */
  undo(): Promise<WorkbookState>;

  /** Makes the last change taken back again, if there's one. */
  redo(): Promise<WorkbookState>;

  /**
   * Writes the workbook as an xlsx file named `fileName`, in a temporary folder that `IronCalc.share` can share from.
   *
   * @throws If IronCalc can't write it, or `fileName` isn't a plain file name ending in `.xlsx`.
   */
  exportXlsx(fileName: string): Promise<XlsxFile>;
}

export * from "#nitro/Workbook";
