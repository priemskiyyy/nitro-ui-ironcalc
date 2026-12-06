import type { CellStyle } from "nitro-ui-ironcalc";

import { FONT_SCALE } from "constants/GRID";

/** Excel's default font size, for cells IronCalc hasn't read yet. */
const DEFAULT_FONT_SIZE = 11;

/** The size the cell's text is drawn at, in points. */
export const cellFontSize = (style: CellStyle | undefined): number =>
  (style?.fontSize ?? DEFAULT_FONT_SIZE) * FONT_SCALE;
