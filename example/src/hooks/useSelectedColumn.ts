import { useSyncExternalStore } from "react";

import type { CellAddress } from "types/CellAddress";
import type { MutableValue } from "types/MutableValue";

/**
 * The column selected in `row`, or 0 if the selection is in another row. Only the rows the selection leaves and
 * enters re-render when it moves.
 */
export const useSelectedColumn = (
  selection: MutableValue<CellAddress>,
  row: number
): number =>
  useSyncExternalStore(selection.subscribe, () => {
    const selected = selection.get();
    return selected.row === row ? selected.column : 0;
  });
