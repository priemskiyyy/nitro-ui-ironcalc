import type { CellBlock, CellStyle } from "nitro-ui-ironcalc";
import { z } from "zod";

const COLOR_SCHEMA = z.int().min(0).max(0xffffffff);

const BORDER_LINE_SCHEMA = z.object({
  color: COLOR_SCHEMA,
  width: z.number().nonnegative(),
});

const CELL_STYLE_SCHEMA = z.object({
  index: z.int(),
  textColor: COLOR_SCHEMA.optional(),
  fillColor: COLOR_SCHEMA.optional(),
  fontSize: z.number().positive(),
  isBold: z.boolean(),
  isItalic: z.boolean(),
  isUnderlined: z.boolean(),
  isStruckThrough: z.boolean(),
  wrapsText: z.boolean(),
  horizontal: z.enum(["GENERAL", "LEFT", "CENTER", "RIGHT"]),
  vertical: z.enum(["BOTTOM", "CENTER", "TOP"]),
  top: BORDER_LINE_SCHEMA,
  right: BORDER_LINE_SCHEMA,
  bottom: BORDER_LINE_SCHEMA,
  left: BORDER_LINE_SCHEMA,
}) satisfies z.ZodType<CellStyle>;

const CELL_BLOCK_SCHEMA = z
  .object({
    sheet: z.int().nonnegative(),
    firstRow: z.int().positive(),
    firstColumn: z.int().positive(),
    rowCount: z.int().nonnegative(),
    columnCount: z.int().nonnegative(),
    texts: z.array(z.string()),
    kinds: z.array(z.enum(["EMPTY", "NUMBER", "TEXT", "BOOLEAN", "ERROR"])),
    styleIndexes: z.array(z.int()),
    styles: z.array(CELL_STYLE_SCHEMA),
    colors: z.array(COLOR_SCHEMA),
    rowHeights: z.array(z.number().nonnegative()),
    milliseconds: z.number().nonnegative(),
  })
  .refine(
    (block) =>
      [block.texts, block.kinds, block.styleIndexes, block.colors].every(
        (cells) => cells.length === block.rowCount * block.columnCount
      ) && block.rowHeights.length === block.rowCount,
    "A block has one entry for each of its cells, and one height for each of its rows."
  ) satisfies z.ZodType<CellBlock>;

/**
 * Checks a block of cells as the native side read it: that each array has an entry for each cell, so the grid can read
 * them by index.
 *
 * @throws If the block doesn't fit, which would be a bug in the module.
 */
export const parseCellBlock = (block: CellBlock): CellBlock =>
  CELL_BLOCK_SCHEMA.parse(block);
