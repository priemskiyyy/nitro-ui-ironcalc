import { useEffect, useEffectEvent, useState } from "react";
import { TapGestureRecognizer } from "nitro-ui-renderer";
import type { View as NativeView } from "nitro-ui-renderer/hybrids";

/** A recognizer for a view's `gestureRecognizers` that calls `onTap` with the view on each tap. */
export const useTapGesture = (
  onTap: (view: NativeView) => void
): TapGestureRecognizer[] => {
  // One recognizer for the component's life, so the view keeps the same one from render to render.
  const [recognizer] = useState(() => new TapGestureRecognizer());
  const handleTap = useEffectEvent(onTap);

  // Its handler is set once: each one set makes a native callback, which every cell of a row would otherwise make
  // again whenever the list recycles the row.
  useEffect(() => {
    recognizer.onTap = (_recognizer, view) => {
      handleTap(view);
    };
  }, [recognizer]);

  return [recognizer];
};
