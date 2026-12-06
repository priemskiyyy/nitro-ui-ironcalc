import type React from "react";
import { Text } from "nitro-ui-renderer";

import { PALETTE } from "constants/PALETTE";
import type { ShownCell } from "types/ShownCell";
import { cellFontSize } from "utils/cellFontSize";
import { cellTextAlignment } from "utils/cellTextAlignment";

type CellTextProps = {
  cell: ShownCell;
};

// What a cell shows, in its font, colour and alignment.
const CellText: React.FunctionComponent<CellTextProps> = ({ cell }) => (
  <Text
    numberOfLines={cell.style?.wrapsText === true ? 0 : 1}
    ellipsizeMode="clip"
    textAlign={cellTextAlignment(cell)}
    fontSize={cellFontSize(cell.style)}
    fontWeight={cell.style?.isBold === true ? "bold" : "regular"}
    color={
      cell.formatColor === 0
        ? (cell.style?.textColor ?? PALETTE.INK)
        : cell.formatColor
    }
  >
    {cell.text}
  </Text>
);

export default CellText;
