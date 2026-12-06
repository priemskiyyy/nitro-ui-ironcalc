import type React from "react";
import { View } from "nitro-ui-renderer";
import { IronCalc } from "nitro-ui-ironcalc";

import ColumnHeader from "components/ColumnHeader";
import { HEADER_HEIGHT } from "constants/GRID";
import { PALETTE } from "constants/PALETTE";
import { useValue } from "hooks/useValue";
import type { SheetLayout } from "types/SheetLayout";
import type { Document } from "utils/createDocument";
import { columnName } from "utils/columnName";

type ColumnHeadersProps = {
  document: Document;
  layout: SheetLayout;
};

// The letters above the columns, laid out as the rows are: the corner and the frozen columns' letters stay put.
const ColumnHeaders: React.FunctionComponent<ColumnHeadersProps> = ({
  document,
  layout,
}) => {
  const { column: selectedColumn } = useValue(document.selection);

  return (
    <View
      layout={{
        flexDirection: "row",
        width: layout.width,
        height: HEADER_HEIGHT,
      }}
      style={{ background: PALETTE.GRIDLINE }}
    >
      <View layout={{ width: layout.pinnedWidth }} />
      {layout.scrollingColumns.map((span) => (
        <ColumnHeader
          key={span.column}
          name={columnName(span.column)}
          width={span.width}
          isSelected={selectedColumn === span.column}
        />
      ))}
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
        <ColumnHeader
          name=""
          width={layout.rowNumberWidth}
          isSelected={false}
        />
        {layout.frozenColumns.map((span) => (
          <ColumnHeader
            key={span.column}
            name={columnName(span.column)}
            width={span.width}
            isSelected={selectedColumn === span.column}
          />
        ))}
      </View>
    </View>
  );
};

export default ColumnHeaders;
