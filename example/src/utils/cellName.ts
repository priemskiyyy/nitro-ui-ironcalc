import type { CellAddress } from "types/CellAddress";
import { columnName } from "utils/columnName";

/** A cell's name as Excel writes it, such as B3. */
export const cellName = ({ row, column }: CellAddress): string =>
  `${columnName(column)}${row.toString()}`;
