import type React from "react";

import FormulaBar from "components/FormulaBar";
import SheetGrid from "components/SheetGrid";
import SheetTabs from "components/SheetTabs";
import StatusLine from "components/StatusLine";
import { useValue } from "hooks/useValue";
import type { Document } from "utils/createDocument";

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

  return (
    <>
      <FormulaBar document={document} />
      {/* A sheet of its own starts at its top left. */}
      <SheetGrid key={sheet} document={document} sheet={sheet} />
      <SheetTabs document={document} />
      <StatusLine document={document} onPress={onBenchmarkPress} />
    </>
  );
};

export default Workspace;
