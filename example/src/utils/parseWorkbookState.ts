import type { WorkbookState } from "nitro-ui-ironcalc";
import { z } from "zod";

const SHEET_SUMMARY_SCHEMA = z
  .object({
    name: z.string(),
    rowCount: z.int().positive(),
    columnCount: z.int().positive(),
    frozenRows: z.int().nonnegative(),
    frozenColumns: z.int().nonnegative(),
    isHidden: z.boolean(),
    columnWidths: z.array(z.number().nonnegative()),
  })
  .refine(
    (sheet) => sheet.columnWidths.length === sheet.columnCount,
    "A sheet has a width for each of its columns."
  );

const WORKBOOK_STATE_SCHEMA = z.object({
  sheets: z.array(SHEET_SUMMARY_SCHEMA).min(1),
  canUndo: z.boolean(),
  canRedo: z.boolean(),
  milliseconds: z.number().nonnegative(),
}) satisfies z.ZodType<WorkbookState>;

/**
 * Checks what a workbook has, as the native side reports it after it opens and after each change.
 *
 * @throws If it doesn't fit, which would be a bug in the module.
 */
export const parseWorkbookState = (state: WorkbookState): WorkbookState =>
  WORKBOOK_STATE_SCHEMA.parse(state);
