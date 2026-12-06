import type React from "react";

import GridCell from "components/GridCell";
import SpilledText from "components/SpilledText";
import type { CellPage } from "types/CellPage";
import type { ColumnSpan } from "types/ColumnSpan";
import type { CellCache } from "utils/createCellCache";
import type { Document } from "utils/createDocument";
import { shownCell } from "utils/shownCell";
import { textSpills } from "utils/textSpills";

type RowCellsProps = {
  document: Document;
  cache: CellCache;
  page: CellPage | undefined;
  row: number;
  spans: ColumnSpan[];
  height: number;
  selectedColumn: number;
};

// The cells of a row in `spans`, side by side, and after them the text that runs on over the empty ones.
const RowCells: React.FunctionComponent<RowCellsProps> = ({
  document,
  cache,
  page,
  row,
  spans,
  height,
  selectedColumn,
}) => {
  const spills = textSpills(cache, page, row, spans);

  return (
    <>
      {spans.map((span) => (
        <GridCell
          key={span.column}
          document={document}
          cell={shownCell(cache, page, row, span.column)}
          row={row}
          span={span}
          height={height}
          isSelected={selectedColumn === span.column}
          isTextSpilled={spills.some((spill) => spill.column === span.column)}
        />
      ))}
      {spills.map((spill) => (
        <SpilledText
          key={`spill ${spill.column.toString()}`}
          cell={shownCell(cache, page, row, spill.column)}
          span={spill}
          height={height}
        />
      ))}
    </>
  );
};

export default RowCells;
