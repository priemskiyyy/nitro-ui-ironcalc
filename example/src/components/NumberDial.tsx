import type React from "react";
import { useRef } from "react";
import { GestureRecognizerState, Text, View } from "nitro-ui-renderer";
import type { View as NativeView } from "nitro-ui-renderer/hybrids";

import { PALETTE } from "constants/PALETTE";
import { usePanGesture } from "hooks/usePanGesture";
import { useValue } from "hooks/useValue";
import type { Drag } from "types/Drag";
import { assertUnreachable } from "utils/assertUnreachable";
import { cellName } from "utils/cellName";
import type { Document } from "utils/createDocument";
import { dialStep } from "utils/dialStep";
import { steppedInput } from "utils/steppedInput";

type NumberDialProps = {
  document: Document;
  /** The number in the selected cell. */
  value: number;
};

type Dragging = Drag & { start: number; step: number; steps: number };

const TICK_SPACING = 10;
const TICKS_PER_MARK = 5;
/** The ticks' pattern repeats every mark, so moving them less than a mark looks like moving them any distance. */
const MARK_SPACING = TICK_SPACING * TICKS_PER_MARK;
/** Enough to run past both edges on any phone, and odd, so that the middle one sits under the needle. */
const TICK_COUNT = 61;
const MIDDLE_TICK = (TICK_COUNT - 1) / 2;
const RULER_WIDTH = TICK_COUNT * TICK_SPACING;
const TICKS = Array.from({ length: TICK_COUNT }, (_, index) => index);
const FADE_WIDTH = 40;
const FADE = {
  type: "linear-gradient",
  start: { x: 0, y: 0.5 },
  end: { x: 1, y: 0.5 },
} as const;

// A ruler for the number in the selected cell: dragging it moves the number up and down in steps, and every formula
// that depends on it is worked out again as it goes.
const NumberDial: React.FunctionComponent<NumberDialProps> = ({
  document,
  value,
}) => {
  const selection = useValue(document.selection);
  const ticks = useRef<NativeView | null>(null);
  const dragging = useRef<Dragging | undefined>(undefined);

  const pan = usePanGesture((recognizer, view) => {
    const { state } = recognizer;
    if (state === GestureRecognizerState.Began) {
      dragging.current = {
        ...document.startDrag(),
        start: value,
        step: dialStep(value),
        steps: 0,
      };
      return;
    }
    const drag = dragging.current;
    if (drag === undefined) {
      return;
    }
    const offset = recognizer.translation(view).x;
    if (state === GestureRecognizerState.Changed) {
      ticks.current?.setTranslation(offset % MARK_SPACING, 0, 0);
      const steps = Math.round(offset / TICK_SPACING);
      if (steps !== drag.steps) {
        drag.steps = steps;
        drag.to(steppedInput(drag.start, drag.step, steps));
      }
      return;
    }
    if (
      state === GestureRecognizerState.Ended ||
      state === GestureRecognizerState.Cancelled ||
      state === GestureRecognizerState.Failed
    ) {
      dragging.current = undefined;
      // The ticks settle on the nearest mark, which looks the same as the middle one, so the next drag starts there.
      const mark = Math.round((offset % MARK_SPACING) / MARK_SPACING);
      const settling = ticks.current;
      settling
        ?.animateSpring(0.3, 1, () => {
          settling.setTranslation(mark * MARK_SPACING, 0, 0);
        })
        .startAnimation();
      return;
    }
    if (state === GestureRecognizerState.Possible) {
      return;
    }
    assertUnreachable(state);
  });

  return (
    <View
      layout={{ paddingHorizontal: 8, paddingVertical: 6 }}
      style={{ background: PALETTE.DESK }}
      gestureRecognizers={pan}
    >
      <View
        layout={{
          height: 32,
          paddingLeft: 12,
          flexDirection: "row",
          alignItems: "center",
          overflow: "hidden",
        }}
        style={{ background: PALETTE.PAPER, cornerRadius: 8 }}
      >
        <Text fontSize={12} fontWeight="semibold" color={PALETTE.MUTED_INK}>
          {`Drag to change ${cellName(selection)}`}
        </Text>
        <View
          layout={{
            alignSelf: "stretch",
            flex: 1,
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            overflow: "hidden",
          }}
        >
          <View
            ref={(view) => {
              ticks.current = view;
            }}
            layout={{
              position: "absolute",
              // Its middle tick under the needle: centring with justifyContent lines up a row wider than its box at
              // the start instead.
              left: "50%",
              marginLeft: -RULER_WIDTH / 2,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            {TICKS.map((index) => {
              const isMark = (index - MIDDLE_TICK) % TICKS_PER_MARK === 0;
              return (
                <View
                  key={index}
                  layout={{
                    width: 2,
                    height: isMark ? 14 : 8,
                    marginHorizontal: (TICK_SPACING - 2) / 2,
                  }}
                  style={{
                    background: isMark
                      ? PALETTE.HEADER_INK
                      : PALETTE.GRIDLINE_STRONG,
                    cornerRadius: 1,
                  }}
                />
              );
            })}
          </View>
          <View
            layout={{
              position: "absolute",
              left: 0,
              top: 0,
              bottom: 0,
              width: FADE_WIDTH,
            }}
            style={{
              background: {
                ...FADE,
                colors: [PALETTE.PAPER, PALETTE.PAPER_CLEAR],
              },
            }}
          />
          <View
            layout={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              width: FADE_WIDTH,
            }}
            style={{
              background: {
                ...FADE,
                colors: [PALETTE.PAPER_CLEAR, PALETTE.PAPER],
              },
            }}
          />
          <View
            layout={{ position: "absolute", width: 3, height: 22 }}
            style={{ background: PALETTE.ACCENT, cornerRadius: 1.5 }}
          />
        </View>
      </View>
    </View>
  );
};

export default NumberDial;
