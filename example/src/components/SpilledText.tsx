import type React from "react";
import { View } from "nitro-ui-renderer";

import CellText from "components/CellText";
import { CELL_PADDING, GRIDLINE } from "constants/GRID";
import { VERTICAL_PLACEMENT } from "constants/VERTICAL_PLACEMENT";
import type { ColumnSpan } from "types/ColumnSpan";
import type { ShownCell } from "types/ShownCell";

type SpilledTextProps = {
  cell: ShownCell;
  /** The cell's column, as wide as its text runs. */
  span: ColumnSpan;
  height: number;
};

// A cell's text running on over the empty cells to its right. It comes after them, to be drawn over them, and lets
// taps through to them, so each can still be selected.
const SpilledText: React.FunctionComponent<SpilledTextProps> = ({
  cell,
  span,
  height,
}) => (
  <View
    isUserInteractionEnabled={false}
    layout={{
      position: "absolute",
      left: span.x,
      top: 0,
      width: span.width - GRIDLINE,
      height: height - GRIDLINE,
      paddingHorizontal: CELL_PADDING,
      justifyContent: VERTICAL_PLACEMENT[cell.style?.vertical ?? "BOTTOM"],
    }}
  >
    <CellText cell={cell} />
  </View>
);

export default SpilledText;
