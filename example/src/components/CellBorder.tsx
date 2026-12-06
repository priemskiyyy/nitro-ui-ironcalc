import type React from "react";
import { View } from "nitro-ui-renderer";
import type { BorderLine } from "nitro-ui-ironcalc";

export type Side = "TOP" | "RIGHT" | "BOTTOM" | "LEFT";

type CellBorderProps = {
  side: Side;
  line: BorderLine;
};

/** Where each side's line goes in its cell, `width` points thick. */
const PLACEMENTS = {
  TOP: (width: number) => ({ left: 0, right: 0, top: 0, height: width }),
  RIGHT: (width: number) => ({ top: 0, bottom: 0, right: 0, width }),
  BOTTOM: (width: number) => ({ left: 0, right: 0, bottom: 0, height: width }),
  LEFT: (width: number) => ({ top: 0, bottom: 0, left: 0, width }),
} satisfies Record<Side, (width: number) => object>;

// One side of a cell's border as the file draws it. NitroUI's borders go all the way round, so each side is a view.
const CellBorder: React.FunctionComponent<CellBorderProps> = ({
  side,
  line,
}) => (
  <View
    layout={{ position: "absolute", ...PLACEMENTS[side](line.width) }}
    style={{ background: line.color }}
  />
);

export default CellBorder;
