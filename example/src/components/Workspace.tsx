import type React from "react";
import { useKeyboardInset } from "nitro-ui-renderer";

import FormulaBar from "components/FormulaBar";
import NumberDial from "components/NumberDial";
import SheetGrid from "components/SheetGrid";
import SheetTabs from "components/SheetTabs";
import StatusLine from "components/StatusLine";
import { useSelectedInput } from "hooks/useSelectedInput";
import { useValue } from "hooks/useValue";
import type { Document } from "utils/createDocument";
import { plainNumber } from "utils/plainNumber";

type WorkspaceProps = {
  document: Document;
  onBenchmarkPress: () => void;
};

// An open workbook: the formula bar, the sheet on screen, its tabs, and how long the last thing took.
const Workspace: React.FunctionComponent<WorkspaceProps> = ({
  document,
  onBenchmarkPress,
}) => {
  const sheet = useValue(document.sheet);
  const input = useSelectedInput(document);
  const keyboardInset = useKeyboardInset();
  // A number being typed is changed with the keyboard, not the dial.
  const dialValue =
    input === undefined || keyboardInset > 0 ? undefined : plainNumber(input);

  return (
    <>
      <FormulaBar document={document} />
      {/* A sheet of its own starts at its top left. */}
      <SheetGrid key={sheet} document={document} sheet={sheet} />
      {/* The dial takes the tabs' place, the same height, so that the formulas worked out from the number stay in sight. */}
      {dialValue === undefined ? (
        <SheetTabs document={document} />
      ) : (
        <NumberDial document={document} value={dialValue} />
      )}
      <StatusLine document={document} onPress={onBenchmarkPress} />
    </>
  );
};

export default Workspace;
