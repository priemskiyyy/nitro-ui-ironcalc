import { useEffect, useEffectEvent, useState } from "react";
import { TapGestureRecognizer } from "nitro-ui-renderer";
import type { View as NativeView } from "nitro-ui-renderer/hybrids";

/** A recognizer for a view's `gestureRecognizers` that calls `onTap` with the view on each tap. */
export const useTapGesture = (
  onTap: (view: NativeView) => void
): TapGestureRecognizer[] => {
  // One array for the component's life: a new one makes the view set its recognizers again on every render.
  const [recognizer] = useState(() => new TapGestureRecognizer());
  const [recognizers] = useState(() => [recognizer]);
  const handleTap = useEffectEvent(onTap);

  // Its handler is set once: each one set makes a native callback, which every cell of a row would otherwise make
  // again whenever the list recycles the row.
  useEffect(() => {
    recognizer.onTap = (_recognizer, view) => {
      handleTap(view);
    };
  }, [recognizer]);

  return recognizers;
};
