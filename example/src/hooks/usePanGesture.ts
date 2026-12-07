import { useEffect, useEffectEvent, useState } from "react";
import { PanGestureRecognizer } from "nitro-ui-renderer";
import type { View as NativeView } from "nitro-ui-renderer/hybrids";

/** A pan gesture for a view's `gestureRecognizers`, which calls `onPan` as it begins, moves and ends. */
export const usePanGesture = (
  onPan: (recognizer: PanGestureRecognizer, view: NativeView) => void
): PanGestureRecognizer[] => {
  // One array for the component's life: a new one sets the view's recognizers again, which cancels a pan under way.
  const [recognizer] = useState(() => new PanGestureRecognizer());
  const [recognizers] = useState(() => [recognizer]);
  const handlePan = useEffectEvent(onPan);

  // Its handler is set once, since each one set makes a native callback.
  useEffect(() => {
    recognizer.onPan = (pan, view) => {
      handlePan(pan, view);
    };
  }, [recognizer]);

  return recognizers;
};
