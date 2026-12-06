import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import ToolbarButton from "components/ToolbarButton";
import { PALETTE } from "constants/PALETTE";
import type { Opened } from "types/Opened";

type TopBarProps = {
  opened: Opened;
  onOpen: () => void;
};

export const TOP_BAR_HEIGHT = 52;

// The workbook's name, and what to do with it: open another, or share this one as an xlsx file.
const TopBar: React.FunctionComponent<TopBarProps> = ({ opened, onOpen }) => (
  <View
    layout={{
      height: TOP_BAR_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 12,
    }}
    style={{ background: PALETTE.BAR }}
  >
    <Text
      layout={{ flex: 1 }}
      fontSize={18}
      fontWeight="bold"
      numberOfLines={1}
      color={PALETTE.INK}
    >
      {opened.status === "OPEN" ? opened.document.fileName : opened.fileName}
    </Text>
    <ToolbarButton title="Open" onPress={onOpen} />
    <ToolbarButton
      title="Share"
      isProminent
      isEnabled={opened.status === "OPEN"}
      onPress={() => {
        if (opened.status !== "OPEN") {
          return;
        }
        opened.document.share().catch((error: unknown) => {
          console.error(error);
        });
      }}
    />
  </View>
);

export default TopBar;
