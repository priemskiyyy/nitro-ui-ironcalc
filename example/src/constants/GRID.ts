/** How many rows the grid reads from IronCalc at a time: a screen and a half. */
export const PAGE_ROW_COUNT = 32;

/** Points across for each unit of Excel's column width, the width of a digit, at the grid's zoom. */
export const POINTS_PER_CHARACTER = 7;

/** The margin Excel adds to a column on top of its digits, in points at the grid's zoom. */
export const COLUMN_MARGIN = 5;

/** Points of text for each point of a font's size in the file: Excel's 11 points read small on a phone. */
export const FONT_SCALE = 1.15;

/** Points of row for each point of height in the file, so a row is tall enough to tap. */
export const ROW_SCALE = 1.6;

/** Excel's default row height in points, for rows the grid hasn't read yet. */
export const DEFAULT_ROW_HEIGHT = 15;

/** Excel's default column width, for the spare columns past a sheet's last. */
export const DEFAULT_COLUMN_WIDTH = 8.43;

/** Empty rows and columns past a sheet's last cell, to type into. */
export const SPARE_ROWS = 50;
export const SPARE_COLUMNS = 3;

export const HEADER_HEIGHT = 26;
export const CELL_PADDING = 5;

/**
 * The gap between cells that shows the row's background through, as Excel's gridlines. NitroUI rounds layout to whole
 * points on iOS, which would close a narrower gap.
 */
export const GRIDLINE = 1;

/** How long a cell an edit changed stays highlighted, in seconds. */
export const FLASH_SECONDS = 1.2;
