import { describe, expect, it } from "nitro-ui-harness";
import { Application } from "nitro-ui-renderer";
import { type CellBlock, IronCalc, type Workbook } from "nitro-ui-ironcalc";

/** The budget sample's one sheet, and the cells the tests read: its income, and what's left of it each month. */
const BUDGET = 0;
const INCOME = { row: 3, column: 2 };
const LEFT_EACH_MONTH = { row: 19, column: 2 };
/** Empty cells beside the income and the savings goal, to type formulas into. */
const SCRATCH = { row: 3, column: 3 };
const OTHER_SCRATCH = { row: 4, column: 3 };

const openBudget = async (): Promise<Workbook> => {
  const opened = await IronCalc.openWorkbook(
    IronCalc.bundledFile("samples/budget.xlsx")
  );
  return opened.workbook;
};

/** Where the cell at `row` and `column` is in the block's arrays. */
const indexIn = (
  block: CellBlock,
  { row, column }: { row: number; column: number }
): number =>
  (row - block.firstRow) * block.columnCount + column - block.firstColumn;

/** The text and kind of one cell, read on its own. */
const readCell = async (
  workbook: Workbook,
  cell: { row: number; column: number }
) => {
  const block = await workbook.cells(BUDGET, cell.row, cell.column, 1, 1);
  return { text: block.texts[0], kind: block.kinds[0] };
};

describe("IronCalc.openWorkbook", () => {
  it("opens a workbook with its sheets, frozen panes and column widths", async () => {
    const opened = await IronCalc.openWorkbook(
      IronCalc.bundledFile("samples/budget.xlsx")
    );

    expect(opened.byteCount).toBeGreaterThan(1_000);
    expect(opened.state.canUndo).toBe(false);
    expect(opened.state.sheets).toHaveLength(1);
    expect(opened.state.sheets[0]).toMatchObject({
      name: "Budget",
      frozenRows: 6,
      frozenColumns: 1,
      isHidden: false,
    });
    expect(opened.state.sheets[0]?.columnWidths[0]).toBeCloseTo(24);
  });

  it("rejects a path with no file there, and says so", async () => {
    await expect(IronCalc.openWorkbook("/nowhere/at/all.xlsx")).rejects.toThrow(
      "There's no file at /nowhere/at/all.xlsx"
    );
  });
});

describe("Workbook", () => {
  it("reads cells as their number formats show them, with their kinds and styles", async () => {
    const workbook = await openBudget();

    const block = await workbook.cells(BUDGET, 1, 1, 4, 2);

    expect(block.texts[indexIn(block, INCOME)]).toBe("3,200.00 €");
    expect(block.kinds[indexIn(block, INCOME)]).toBe("NUMBER");
    expect(block.texts[0]).toBe("Household budget");
    expect(block.kinds[0]).toBe("TEXT");
    const title = block.styles.find(
      (style) => style.index === block.styleIndexes[0]
    );
    expect(title).toMatchObject({ isBold: true, fontSize: 14 });
  });

  it("works out every formula that depends on a cell it changes", async () => {
    const workbook = await openBudget();

    const state = await workbook.setInput(
      BUDGET,
      INCOME.row,
      INCOME.column,
      "4000"
    );

    expect(state.canUndo).toBe(true);
    await expect(readCell(workbook, LEFT_EACH_MONTH)).resolves.toEqual({
      text: "1,704.31 €",
      kind: "NUMBER",
    });
  });

  it("shows Excel's errors, such as a division by zero", async () => {
    const workbook = await openBudget();

    await workbook.setInput(BUDGET, SCRATCH.row, SCRATCH.column, "=1/0");

    await expect(readCell(workbook, SCRATCH)).resolves.toEqual({
      text: "#DIV/0!",
      kind: "ERROR",
    });
  });

  it("works out PMT, in the currency format Excel gives it, and SUMIF", async () => {
    const workbook = await openBudget();

    await workbook.setInput(
      BUDGET,
      SCRATCH.row,
      SCRATCH.column,
      "=PMT(5%/12,360,-250000)"
    );
    const payment = await readCell(workbook, SCRATCH);
    await workbook.setInput(
      BUDGET,
      OTHER_SCRATCH.row,
      OTHER_SCRATCH.column,
      '=SUMIF(A7:A16,"Rent",B7:B16)'
    );
    const rent = await readCell(workbook, OTHER_SCRATCH);

    expect(payment.text).toBe("$1,342.05");
    expect(rent.text).toBe("1100");
  });

  it("undoes a change and redoes it", async () => {
    const workbook = await openBudget();
    await workbook.setInput(BUDGET, INCOME.row, INCOME.column, "4000");

    const undone = await workbook.undo();
    const afterUndo = await readCell(workbook, LEFT_EACH_MONTH);
    const redone = await workbook.redo();
    const afterRedo = await readCell(workbook, LEFT_EACH_MONTH);

    expect(undone).toMatchObject({ canUndo: false, canRedo: true });
    expect(afterUndo.text).toBe("904.31 €");
    expect(redone).toMatchObject({ canUndo: true, canRedo: false });
    expect(afterRedo.text).toBe("1,704.31 €");
  });

  it("takes back a value dragged through many in one undo", async () => {
    const workbook = await openBudget();
    await workbook.setInput(BUDGET, INCOME.row, INCOME.column, "3300");
    await workbook.replaceLastInput(BUDGET, INCOME.row, INCOME.column, "3700");
    await workbook.replaceLastInput(BUDGET, INCOME.row, INCOME.column, "4000");
    const dragged = await readCell(workbook, LEFT_EACH_MONTH);

    const undone = await workbook.undo();
    const afterUndo = await readCell(workbook, LEFT_EACH_MONTH);

    expect(dragged.text).toBe("1,704.31 €");
    expect(undone).toMatchObject({ canUndo: false, canRedo: true });
    expect(afterUndo.text).toBe("904.31 €");
  });

  it("reads what was typed in a cell, formula and all", async () => {
    const workbook = await openBudget();

    await expect(
      workbook.input(BUDGET, LEFT_EACH_MONTH.row, LEFT_EACH_MONTH.column)
    ).resolves.toBe("=$B$3-F17");
  });

  it("refuses rows and columns that aren't whole numbers from 1", async () => {
    const workbook = await openBudget();

    expect(() => workbook.cells(BUDGET, 0, 1, 1, 1)).toThrow("whole number");
    expect(() => workbook.input(BUDGET, 1, 1.5)).toThrow("whole number");
    expect(() => workbook.setInput(-1, 1, 1, "1")).toThrow("whole number");
  });

  it("exports an xlsx that opens again with its formulas and formats", async () => {
    const workbook = await openBudget();
    await workbook.setInput(BUDGET, INCOME.row, INCOME.column, "4000");

    const file = await workbook.exportXlsx("round-trip.xlsx");
    const reopened = await IronCalc.openWorkbook(file.path);

    expect(file.path).toMatch(/\/ironcalc\/round-trip\.xlsx$/);
    expect(file.byteCount).toBeGreaterThan(1_000);
    expect(reopened.state.sheets[0]).toMatchObject({
      frozenRows: 6,
      frozenColumns: 1,
    });
    await expect(readCell(reopened.workbook, LEFT_EACH_MONTH)).resolves.toEqual(
      {
        text: "1,704.31 €",
        kind: "NUMBER",
      }
    );
    await expect(
      reopened.workbook.input(
        BUDGET,
        LEFT_EACH_MONTH.row,
        LEFT_EACH_MONTH.column
      )
    ).resolves.toBe("=$B$3-F17");
  });

  it("refuses to export to anything but a plain file name ending in .xlsx", async () => {
    const workbook = await openBudget();

    expect(() => workbook.exportXlsx("../escape.xlsx")).toThrow(
      "plain file name"
    );
    expect(() => workbook.exportXlsx("notes.csv")).toThrow("plain file name");
    expect(() => workbook.exportXlsx(".xlsx")).toThrow("plain file name");
  });
});

describe("IronCalc", () => {
  it("finds the files bundled with the app, by their path in its bundle or assets", () => {
    expect(IronCalc.bundledFile("samples/loan.xlsx")).toMatch(/\/loan\.xlsx$/);
  });

  it("refuses a file the app doesn't bundle", () => {
    expect(() => IronCalc.bundledFile("samples/nowhere.xlsx")).toThrow();
  });

  it("sets up a multiline TextInput for typing formulas", () => {
    expect(() => {
      IronCalc.setUpFormulaInput(Application.createTextInput(true));
    }).not.toThrow();
  });

  it("refuses to set up a single-line TextInput", () => {
    expect(() => {
      IronCalc.setUpFormulaInput(Application.createTextInput(false));
    }).toThrow("multiline");
  });

  it("refuses to share a file that isn't there", () => {
    expect(() => IronCalc.share("/nowhere/at/all.xlsx")).toThrow("no file");
  });
});
