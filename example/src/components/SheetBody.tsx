import type React from "react";
import { useEffect, useState } from "react";
import {
  createListDataSource,
  List,
  type ListItem,
  View,
} from "nitro-ui-renderer";

import ColumnHeaders from "components/ColumnHeaders";
import GridRow from "components/GridRow";
import { DEFAULT_ROW_HEIGHT, ROW_SCALE } from "constants/GRID";
import { useValue } from "hooks/useValue";
import type { Document } from "utils/createDocument";
import { sheetLayout } from "utils/sheetLayout";
import { sheetOf } from "utils/sheetOf";

type SheetBodyProps = {
  document: Document;
  sheet: number;
};

type RowItems = { ROW: { row: number } };

/** The rows the list scrolls through: those past the frozen ones, to the last shown. */
const rowItems = (frozenRows: number, lastRow: number): ListItem<RowItems>[] =>
  Array.from({ length: lastRow - frozenRows }, (_, index) => {
    const row = frozenRows + index + 1;
    return { key: row.toString(), type: "ROW", data: { row } };
  });

// A whole sheet, as wide as its columns: the column letters and frozen rows stay at the top, and the rest scroll up
// and down in a list that makes views only for the rows on screen, and reuses them.
const SheetBody: React.FunctionComponent<SheetBodyProps> = ({
  document,
  sheet,
}) => {
  const state = useValue(document.state);
  const layout = sheetLayout(sheetOf(state, sheet));
  const { frozenRows, lastRow } = layout;
  const cache = document.cells(sheet);
  const [rows] = useState(() => {
    const source = createListDataSource<RowItems>({
      isContentEqualByType: {
        ROW: (previous, next) => previous.data.row === next.data.row,
      },
    });
    source.replaceData(rowItems(frozenRows, lastRow));
    return source;
  });

  useEffect(() => {
    rows.replaceData(rowItems(frozenRows, lastRow));
  }, [rows, frozenRows, lastRow]);

  return (
    <View layout={{ flex: 1 }}>
      <ColumnHeaders document={document} layout={layout} />
      {Array.from({ length: frozenRows }, (_, index) => (
        <GridRow
          key={index + 1}
          document={document}
          cache={cache}
          layout={layout}
          row={index + 1}
        />
      ))}
      <List
        dataSource={rows}
        renderers={{
          ROW: ({ item }) => (
            <GridRow
              document={document}
              cache={cache}
              layout={layout}
              row={item.data.row}
            />
          ),
        }}
        estimatedItemSize={DEFAULT_ROW_HEIGHT * ROW_SCALE}
        layout={{ flex: 1 }}
      />
    </View>
  );
};

export default SheetBody;
