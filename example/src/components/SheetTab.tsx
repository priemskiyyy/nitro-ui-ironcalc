import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { PALETTE } from "constants/PALETTE";
import { useTapGesture } from "hooks/useTapGesture";

type SheetTabProps = {
  name: string;
  isShown: boolean;
  onPress: () => void;
};

const SheetTab: React.FunctionComponent<SheetTabProps> = ({
  name,
  isShown,
  onPress,
}) => {
  const tap = useTapGesture(onPress);

  return (
    <View
      layout={{ height: 32, paddingHorizontal: 14, justifyContent: "center" }}
      style={{
        background: isShown ? PALETTE.PAPER : PALETTE.DESK,
        cornerRadius: 8,
      }}
      gestureRecognizers={tap}
    >
      <Text
        fontSize={14}
        fontWeight={isShown ? "semibold" : "regular"}
        numberOfLines={1}
        color={isShown ? PALETTE.ACCENT : PALETTE.MUTED_INK}
      >
        {name}
      </Text>
    </View>
  );
};

export default SheetTab;
