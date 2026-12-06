import type React from "react";
import { AnimationCurve, View } from "nitro-ui-renderer";

import { FLASH_SECONDS } from "constants/GRID";
import { PALETTE } from "constants/PALETTE";

// A highlight over a cell an edit changed, which fades as soon as it's on screen. A new key for each change mounts a
// new one, so a cell that changes again flashes again.
const ChangeFlash: React.FunctionComponent = () => (
  <View
    ref={(view) => {
      if (view === null) {
        return;
      }
      view
        .animate(FLASH_SECONDS, AnimationCurve.EaseOut, () => {
          view.opacity = 0;
        })
        .startAnimation();
    }}
    layout={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
    style={{ background: PALETTE.FLASH }}
  />
);

export default ChangeFlash;
