import type React from "react";
import { useState } from "react";
import { useKeyboardInset, useSafeAreaInsets, View } from "nitro-ui-renderer";

import BenchmarkOverlay from "components/BenchmarkOverlay";
import OpenMenu from "components/OpenMenu";
import Placeholder from "components/Placeholder";
import TopBar, { TOP_BAR_HEIGHT } from "components/TopBar";
import Workspace from "components/Workspace";
import { PALETTE } from "constants/PALETTE";
import { useBenchmark } from "hooks/useBenchmark";
import { useOpenedWorkbook } from "hooks/useOpenedWorkbook";

// An Excel workbook, opened and worked out on the phone: the bar on top, the sheet under it, shrinking above the
// keyboard while a formula is typed.
const App: React.FunctionComponent = () => {
  const insets = useSafeAreaInsets();
  const keyboardInset = useKeyboardInset();
  const { opened, openSample, pick } = useOpenedWorkbook();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const benchmark = useBenchmark();

  return (
    <View
      layout={{
        flex: 1,
        paddingTop: insets.top,
        paddingBottom: Math.max(insets.bottom, keyboardInset),
      }}
      style={{ background: PALETTE.DESK }}
    >
      <TopBar
        opened={opened}
        onOpen={() => {
          setIsMenuOpen(true);
        }}
      />
      {opened.status === "OPEN" ? (
        <Workspace
          key={opened.document.fileName}
          document={opened.document}
          onBenchmarkPress={benchmark.run}
        />
      ) : (
        <Placeholder
          title={
            opened.status === "OPENING"
              ? `Opening ${opened.fileName}…`
              : `Couldn't open ${opened.fileName}`
          }
          detail={opened.status === "FAILED" ? opened.message : undefined}
        />
      )}
      {isMenuOpen ? (
        <OpenMenu
          top={insets.top + TOP_BAR_HEIGHT}
          onSample={(fileName) => {
            setIsMenuOpen(false);
            openSample(fileName);
          }}
          onPick={() => {
            setIsMenuOpen(false);
            pick();
          }}
          onDismiss={() => {
            setIsMenuOpen(false);
          }}
        />
      ) : null}
      <BenchmarkOverlay state={benchmark.state} onDismiss={benchmark.dismiss} />
    </View>
  );
};

export default App;
