import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { PALETTE } from "constants/PALETTE";
import { useTapGesture } from "hooks/useTapGesture";

type ToolbarButtonProps = {
  title: string;
  isEnabled?: boolean;
  /** The app's main action stands out in its accent colour. */
  isProminent?: boolean;
  onPress: () => void;
};

const ToolbarButton: React.FunctionComponent<ToolbarButtonProps> = ({
  title,
  isEnabled = true,
  isProminent = false,
  onPress,
}) => {
  const tap = useTapGesture(() => {
    if (isEnabled) {
      onPress();
    }
  });

  return (
    <View
      layout={{ height: 34, paddingHorizontal: 12, justifyContent: "center" }}
      style={{
        background: isProminent ? PALETTE.ACCENT : PALETTE.HEADER,
        cornerRadius: 17,
        opacity: isEnabled ? 1 : 0.4,
      }}
      gestureRecognizers={tap}
    >
      <Text
        fontSize={14}
        fontWeight="semibold"
        color={isProminent ? PALETTE.ON_ACCENT : PALETTE.INK}
      >
        {title}
      </Text>
    </View>
  );
};

export default ToolbarButton;
