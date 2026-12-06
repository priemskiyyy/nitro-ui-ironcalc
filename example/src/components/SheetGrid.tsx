import type React from "react";
import { useEffect, useState } from "react";
import { createListDataSource, List, type ListItem } from "nitro-ui-renderer";

import SheetBody from "components/SheetBody";
import { useValue } from "hooks/useValue";
import type { Document } from "utils/createDocument";
import { sheetLayout } from "utils/sheetLayout";
import { sheetOf } from "utils/sheetOf";

type SheetGridProps = {
  document: Document;
  sheet: number;
};

type SheetItems = { SHEET: { sheet: number } };

const sheetItem = (sheet: number, width: number): ListItem<SheetItems> => ({
  key: sheet.toString(),
  type: "SHEET",
  data: { sheet },
  width,
});

// A sheet scrolls sideways as one item of a horizontal list, since NitroUI's ScrollView scrolls only up and down on
// Android. Its rows scroll up and down in a list of their own inside it.
const SheetGrid: React.FunctionComponent<SheetGridProps> = ({
  document,
  sheet,
}) => {
  const state = useValue(document.state);
  const { width } = sheetLayout(sheetOf(state, sheet));
  const [source] = useState(() => {
    const created = createListDataSource<SheetItems>({
      isContentEqualByType: { SHEET: () => true },
    });
    created.replaceData([sheetItem(sheet, width)]);
    return created;
  });

  useEffect(() => {
    source.replaceData([sheetItem(sheet, width)]);
  }, [source, sheet, width]);

  return (
    <List
      dataSource={source}
      horizontal
      renderers={{
        SHEET: ({ item }) => (
          <SheetBody document={document} sheet={item.data.sheet} />
        ),
      }}
      layout={{ flex: 1 }}
    />
  );
};

export default SheetGrid;
