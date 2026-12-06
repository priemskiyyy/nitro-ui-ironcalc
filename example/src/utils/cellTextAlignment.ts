import type { TextProps } from "nitro-ui-renderer";
import type { CellKind, HorizontalAlignment } from "nitro-ui-ironcalc";

import type { ShownCell } from "types/ShownCell";

export type TextAlignment = NonNullable<TextProps["textAlign"]>;

/** Where Excel's General alignment puts what a cell holds. */
const GENERAL_ALIGNMENT = {
  EMPTY: "start",
  NUMBER: "end",
  TEXT: "start",
  BOOLEAN: "center",
  ERROR: "center",
} satisfies Record<CellKind, TextAlignment>;

const ALIGNMENT = {
  GENERAL: undefined,
  LEFT: "start",
  CENTER: "center",
  RIGHT: "end",
} satisfies Record<HorizontalAlignment, TextAlignment | undefined>;

/** Where the cell's text sits across it: as its style says, or as General puts what it holds. */
export const cellTextAlignment = (cell: ShownCell): TextAlignment =>
  ALIGNMENT[cell.style?.horizontal ?? "GENERAL"] ??
  GENERAL_ALIGNMENT[cell.kind];
