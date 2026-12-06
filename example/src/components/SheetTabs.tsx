import type React from "react";
import { View } from "nitro-ui-renderer";

import SheetTab from "components/SheetTab";
import { PALETTE } from "constants/PALETTE";
import { useValue } from "hooks/useValue";
import type { Document } from "utils/createDocument";

type SheetTabsProps = {
  document: Document;
};

// The workbook's sheets, as Excel's tabs along the bottom. Hidden sheets stay hidden, as they do in Excel.
const SheetTabs: React.FunctionComponent<SheetTabsProps> = ({ document }) => {
  const state = useValue(document.state);
  const shownSheet = useValue(document.sheet);

  return (
    <View
      layout={{
        flexDirection: "row",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 6,
      }}
      style={{ background: PALETTE.DESK }}
    >
      {state.sheets.flatMap((summary, sheet) =>
        summary.isHidden
          ? []
          : [
              <SheetTab
                key={summary.name}
                name={summary.name}
                isShown={sheet === shownSheet}
                onPress={() => {
                  document.showSheet(sheet);
                }}
              />,
            ]
      )}
    </View>
  );
};

export default SheetTabs;
