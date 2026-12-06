import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { GRIDLINE, HEADER_HEIGHT } from "constants/GRID";
import { PALETTE } from "constants/PALETTE";

type ColumnHeaderProps = {
  /** The column's letters, or nothing for the corner above the row numbers. */
  name: string;
  width: number;
  isSelected: boolean;
};

const ColumnHeader: React.FunctionComponent<ColumnHeaderProps> = ({
  name,
  width,
  isSelected,
}) => (
  <View
    layout={{
      width: width - GRIDLINE,
      height: HEADER_HEIGHT - GRIDLINE,
      marginRight: GRIDLINE,
      justifyContent: "center",
    }}
    style={{
      background: isSelected ? PALETTE.SELECTED_HEADER : PALETTE.HEADER,
    }}
  >
    <Text
      fontSize={12}
      fontWeight="medium"
      textAlign="center"
      numberOfLines={1}
      color={PALETTE.HEADER_INK}
    >
      {name}
    </Text>
  </View>
);

export default ColumnHeader;
