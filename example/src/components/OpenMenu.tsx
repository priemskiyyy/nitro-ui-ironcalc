import type React from "react";
import { View } from "nitro-ui-renderer";

import OpenMenuItem from "components/OpenMenuItem";
import { PALETTE } from "constants/PALETTE";
import { SAMPLES } from "constants/SAMPLES";
import { useTapGesture } from "hooks/useTapGesture";

type OpenMenuProps = {
  top: number;
  onSample: (fileName: string) => void;
  onPick: () => void;
  onDismiss: () => void;
};

// The bundled samples, and the system's picker for a workbook of your own, over the sheet. Tapping beside it closes it.
const OpenMenu: React.FunctionComponent<OpenMenuProps> = ({
  top,
  onSample,
  onPick,
  onDismiss,
}) => {
  const dismiss = useTapGesture(onDismiss);

  return (
    <View
      layout={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
      style={{ background: "#00000022" }}
      gestureRecognizers={dismiss}
    >
      <View
        layout={{
          position: "absolute",
          top,
          left: 8,
          right: 8,
          paddingVertical: 6,
        }}
        style={{ background: PALETTE.PAPER, cornerRadius: 14 }}
      >
        {SAMPLES.map((sample) => (
          <OpenMenuItem
            key={sample.fileName}
            title={sample.title}
            detail={sample.detail}
            onPress={() => {
              onSample(sample.fileName);
            }}
          />
        ))}
        <OpenMenuItem
          title="From Files…"
          detail="Any .xlsx on the phone, or in a cloud drive"
          onPress={onPick}
        />
      </View>
    </View>
  );
};

export default OpenMenu;
