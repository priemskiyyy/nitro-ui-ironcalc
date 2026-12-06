import { useSyncExternalStore } from "react";

import type { CellPage } from "types/CellPage";
import type { CellCache } from "utils/createCellCache";

/** Reads a page of cells, once IronCalc has, and re-renders when a change reads it again. */
export const useCellPage = (
  cache: CellCache,
  page: number
): CellPage | undefined =>
  useSyncExternalStore(
    (listener) => cache.subscribe(page, listener),
    () => cache.getPage(page)
  );
