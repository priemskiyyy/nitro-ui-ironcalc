import type { SheetSummary, WorkbookState } from "nitro-ui-ironcalc";

/**
 * The summary of `sheet`, which the tabs only ever pick from those there are.
 *
 * @throws If the workbook has no such sheet.
 */
export const sheetOf = (state: WorkbookState, sheet: number): SheetSummary => {
  const summary = state.sheets[sheet];
  if (summary === undefined) {
    throw new Error(`The workbook has no sheet ${sheet.toString()}.`);
  }
  return summary;
};
