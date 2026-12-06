import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { PALETTE } from "constants/PALETTE";
import { useTapGesture } from "hooks/useTapGesture";

type OpenMenuItemProps = {
  title: string;
  detail: string;
  onPress: () => void;
};

const OpenMenuItem: React.FunctionComponent<OpenMenuItemProps> = ({
  title,
  detail,
  onPress,
}) => {
  const tap = useTapGesture(onPress);

  return (
    <View
      layout={{ paddingHorizontal: 16, paddingVertical: 10, gap: 2 }}
      gestureRecognizers={tap}
    >
      <Text fontSize={16} fontWeight="semibold" color={PALETTE.INK}>
        {title}
      </Text>
      <Text fontSize={13} color={PALETTE.MUTED_INK}>
        {detail}
      </Text>
    </View>
  );
};

export default OpenMenuItem;
