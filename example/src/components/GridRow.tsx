import type React from "react";
import { View } from "nitro-ui-renderer";
import { IronCalc } from "nitro-ui-ironcalc";

import RowCells from "components/RowCells";
import RowNumber from "components/RowNumber";
import { PALETTE } from "constants/PALETTE";
import { useCellPage } from "hooks/useCellPage";
import { useSelectedColumn } from "hooks/useSelectedColumn";
import type { SheetLayout } from "types/SheetLayout";
import { type CellCache, pageOf } from "utils/createCellCache";
import type { Document } from "utils/createDocument";
import { rowPoints } from "utils/rowPoints";

type GridRowProps = {
  document: Document;
  cache: CellCache;
  layout: SheetLayout;
  row: number;
};

// A row of cells. The row number and the frozen columns come last, over the cells that scroll under them, and stay put
// as the sheet scrolls sideways. The row's background shows between the cells, as gridlines.
const GridRow: React.FunctionComponent<GridRowProps> = ({
  document,
  cache,
  layout,
  row,
}) => {
  const page = useCellPage(cache, pageOf(row));
  const selectedColumn = useSelectedColumn(document.selection, row);
  const height = rowPoints(page, row);

  return (
    <View
      layout={{ flexDirection: "row", width: layout.width, height }}
      style={{ background: PALETTE.GRIDLINE }}
    >
      <View layout={{ width: layout.pinnedWidth }} />
      <RowCells
        document={document}
        cache={cache}
        page={page}
        row={row}
        spans={layout.scrollingColumns}
        height={height}
        selectedColumn={selectedColumn}
      />
      <View
        ref={(view) => {
          if (view !== null) {
            IronCalc.pinToLeadingEdge(view);
          }
        }}
        layout={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          flexDirection: "row",
        }}
        style={{ background: PALETTE.GRIDLINE }}
      >
        <RowNumber
          row={row}
          width={layout.rowNumberWidth}
          isSelected={selectedColumn > 0}
        />
        <RowCells
          document={document}
          cache={cache}
          page={page}
          row={row}
          spans={layout.frozenColumns}
          height={height}
          selectedColumn={selectedColumn}
        />
      </View>
    </View>
  );
};

export default GridRow;
