import { useEffect, useState } from "react";

import { useValue } from "hooks/useValue";
import type { CellAddress } from "types/CellAddress";
import type { Document } from "utils/createDocument";

type ReadInput = { sheet: number; selection: CellAddress; input: string };

/**
 * What was typed in the selected cell, read again whenever the selection or the workbook changes, and undefined until
 * it's read for the cell selected now.
 */
export const useSelectedInput = (document: Document): string | undefined => {
  const selection = useValue(document.selection);
  const sheet = useValue(document.sheet);
  const state = useValue(document.state);
  const [read, setRead] = useState<ReadInput>();

  useEffect(() => {
    let isCurrent = true;
    document.workbook
      .input(sheet, selection.row, selection.column)
      .then((input) => {
        if (isCurrent) {
          setRead({ sheet, selection, input });
        }
      })
      .catch((error: unknown) => {
        console.error(error);
      });
    return () => {
      isCurrent = false;
    };
  }, [document, sheet, selection, state]);

  return read?.sheet === sheet && read.selection === selection
    ? read.input
    : undefined;
};
