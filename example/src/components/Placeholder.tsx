import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { PALETTE } from "constants/PALETTE";

type PlaceholderProps = {
  title: string;
  detail?: string;
};

// What shows while a workbook opens, or when it can't.
const Placeholder: React.FunctionComponent<PlaceholderProps> = ({
  title,
  detail,
}) => (
  <View
    layout={{
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      padding: 24,
    }}
  >
    <Text
      fontSize={17}
      fontWeight="semibold"
      textAlign="center"
      color={PALETTE.INK}
    >
      {title}
    </Text>
    {detail === undefined ? null : (
      <Text fontSize={14} textAlign="center" color={PALETTE.FAILURE}>
        {detail}
      </Text>
    )}
  </View>
);

export default Placeholder;
