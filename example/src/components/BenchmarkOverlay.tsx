import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import BenchmarkReportRows from "components/BenchmarkReportRows";
import { BENCHMARK } from "constants/BENCHMARK";
import { PALETTE } from "constants/PALETTE";
import { useTapGesture } from "hooks/useTapGesture";
import type { BenchmarkState } from "types/BenchmarkState";

type BenchmarkOverlayProps = {
  state: BenchmarkState;
  onDismiss: () => void;
};

// Over everything, so a screenshot of it is the whole result. Once it's done, a tap anywhere hides it.
const BenchmarkOverlay: React.FunctionComponent<BenchmarkOverlayProps> = ({
  state,
  onDismiss,
}) => {
  const tap = useTapGesture(() => {
    if (state.status !== "RUNNING") {
      onDismiss();
    }
  });
  if (state.status === "IDLE") {
    return null;
  }

  return (
    <View
      layout={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        justifyContent: "center",
        padding: 24,
      }}
      style={{ background: PALETTE.SCRIM }}
      gestureRecognizers={tap}
    >
      <View
        layout={{ padding: 20 }}
        style={{ background: PALETTE.PAPER, cornerRadius: 16 }}
      >
        {state.status === "DONE" ? (
          <BenchmarkReportRows report={state.report} />
        ) : (
          <Text
            fontSize={15}
            color={
              state.status === "FAILED" ? PALETTE.FAILURE : PALETTE.MUTED_INK
            }
          >
            {state.status === "FAILED"
              ? state.message
              : `Opening, changing and exporting ${BENCHMARK.FILE_NAME}…`}
          </Text>
        )}
      </View>
    </View>
  );
};

export default BenchmarkOverlay;
