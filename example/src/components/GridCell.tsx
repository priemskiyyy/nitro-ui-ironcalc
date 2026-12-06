import type React from "react";
import { View } from "nitro-ui-renderer";
import type { CellStyle } from "nitro-ui-ironcalc";

import CellBorder, { type Side } from "components/CellBorder";
import CellText from "components/CellText";
import ChangeFlash from "components/ChangeFlash";
import { CELL_PADDING, GRIDLINE } from "constants/GRID";
import { PALETTE } from "constants/PALETTE";
import { VERTICAL_PLACEMENT } from "constants/VERTICAL_PLACEMENT";
import { useTapGesture } from "hooks/useTapGesture";
import type { ColumnSpan } from "types/ColumnSpan";
import type { ShownCell } from "types/ShownCell";
import type { Document } from "utils/createDocument";

type GridCellProps = {
  document: Document;
  cell: ShownCell;
  row: number;
  span: ColumnSpan;
  height: number;
  isSelected: boolean;
  /** Whether the cell's text runs on over the cells to its right, which the row draws over them instead. */
  isTextSpilled: boolean;
};

const SIDES: Side[] = ["TOP", "RIGHT", "BOTTOM", "LEFT"];

const LINES = {
  TOP: "top",
  RIGHT: "right",
  BOTTOM: "bottom",
  LEFT: "left",
} satisfies Record<Side, keyof CellStyle>;

// One cell, as its style and number format show it. Tapping it selects it for the formula bar.
const GridCell: React.FunctionComponent<GridCellProps> = ({
  document,
  cell,
  row,
  span,
  height,
  isSelected,
  isTextSpilled,
}) => {
  const tap = useTapGesture(() => {
    document.selection.set({ row, column: span.column });
  });

  return (
    <View
      layout={{
        width: span.width - GRIDLINE,
        height: height - GRIDLINE,
        marginRight: GRIDLINE,
        paddingHorizontal: CELL_PADDING,
        justifyContent: VERTICAL_PLACEMENT[cell.style?.vertical ?? "BOTTOM"],
      }}
      style={{ background: cell.style?.fillColor ?? PALETTE.PAPER }}
      gestureRecognizers={tap}
    >
      {cell.changeGeneration === undefined ? null : (
        <ChangeFlash key={cell.changeGeneration} />
      )}
      {cell.text === "" || isTextSpilled ? null : <CellText cell={cell} />}
      {SIDES.flatMap((side) => {
        const line = cell.style?.[LINES[side]];
        return line === undefined || line.width === 0
          ? []
          : [<CellBorder key={side} side={side} line={line} />];
      })}
      {isSelected ? (
        <View
          layout={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            borderWidth: 2,
          }}
          style={{ borderColor: PALETTE.ACCENT }}
        />
      ) : null}
    </View>
  );
};

export default GridCell;
