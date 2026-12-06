import type React from "react";
import { Text, View } from "nitro-ui-renderer";

import { PALETTE } from "constants/PALETTE";
import { useTapGesture } from "hooks/useTapGesture";
import { useValue } from "hooks/useValue";
import type { Document } from "utils/createDocument";
import { describeStatus } from "utils/describeStatus";

type StatusLineProps = {
  document: Document;
  /** Runs the benchmark: the line is where its numbers are. */
  onPress: () => void;
};

// How long IronCalc took for what happened last, or why it failed: the numbers the demo is about.
const StatusLine: React.FunctionComponent<StatusLineProps> = ({
  document,
  onPress,
}) => {
  const status = useValue(document.status);
  const tap = useTapGesture(onPress);

  return (
    <View
      layout={{ paddingHorizontal: 12, paddingBottom: 6 }}
      style={{ background: PALETTE.DESK }}
      gestureRecognizers={tap}
    >
      <Text
        fontSize={12}
        numberOfLines={2}
        color={status.type === "FAILED" ? PALETTE.FAILURE : PALETTE.MUTED_INK}
      >
        {describeStatus(status)}
      </Text>
    </View>
  );
};

export default StatusLine;
