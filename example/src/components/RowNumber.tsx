import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { GRIDLINE } from "constants/GRID";
import { PALETTE } from "constants/PALETTE";

type RowNumberProps = {
  row: number;
  width: number;
  /** Whether the selected cell is in this row, which Excel shows by tinting its number. */
  isSelected: boolean;
};

const RowNumber: React.FunctionComponent<RowNumberProps> = ({
  row,
  width,
  isSelected,
}) => (
  <View
    layout={{
      width: width - GRIDLINE,
      marginRight: GRIDLINE,
      justifyContent: "center",
    }}
    style={{
      background: isSelected ? PALETTE.SELECTED_HEADER : PALETTE.HEADER,
    }}
  >
    <Text
      fontSize={12}
      textAlign="center"
      numberOfLines={1}
      color={PALETTE.HEADER_INK}
    >
      {row.toString()}
    </Text>
  </View>
);

export default RowNumber;
