import type React from "react";
import { useEffect, useRef } from "react";
import { Text, TextInput, useKeyboardInset, View } from "nitro-ui-renderer";
import type { TextInput as NativeTextInput } from "nitro-ui-renderer/hybrids";
import { IronCalc } from "nitro-ui-ironcalc";

import ToolbarButton from "components/ToolbarButton";
import { PALETTE } from "constants/PALETTE";
import { useValue } from "hooks/useValue";
import { cellName } from "utils/cellName";
import type { Document } from "utils/createDocument";

type FormulaBarProps = {
  document: Document;
};

const HEIGHT = 40;

/** About the height of a line of the input's text, at its 17 points, which the padding around it centres. */
const LINE_HEIGHT = 20;

// The selected cell's name, and what was typed in it, to change. Return puts the text in the cell. NitroUI's input has
// no event for Return, so the input is multiline, and the newline Return types is taken as the signal and dropped.
const FormulaBar: React.FunctionComponent<FormulaBarProps> = ({ document }) => {
  const selection = useValue(document.selection);
  const sheet = useValue(document.sheet);
  const state = useValue(document.state);
  const input = useRef<NativeTextInput | null>(null);
  const keyboardInset = useKeyboardInset();

  // What's typed in a cell can change with the selection, and with any change to the workbook, such as an undo.
  useEffect(() => {
    let isCurrent = true;
    document.workbook
      .input(sheet, selection.row, selection.column)
      .then((text) => {
        if (isCurrent) {
          input.current?.setText(text);
        }
      })
      .catch((error: unknown) => {
        console.error(error);
      });
    return () => {
      isCurrent = false;
    };
  }, [document, sheet, selection, state]);

  // Android's Back hides the keyboard but leaves the input focused, and a focused input with its cursor showing costs
  // the grid smooth scrolling on a slow phone, so the input lets go once the keyboard is gone, however it went.
  useEffect(() => {
    if (keyboardInset === 0) {
      input.current?.blur();
    }
  }, [keyboardInset]);

  return (
    <View
      layout={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 8,
        paddingVertical: 6,
      }}
      style={{ background: PALETTE.BAR }}
    >
      <View
        layout={{ width: 56, height: HEIGHT, justifyContent: "center" }}
        style={{ background: PALETTE.HEADER, cornerRadius: 8 }}
      >
        <Text
          fontSize={14}
          fontWeight="semibold"
          textAlign="center"
          numberOfLines={1}
          color={PALETTE.INK}
        >
          {cellName(selection)}
        </Text>
      </View>
      <TextInput
        ref={(field) => {
          input.current = field;
          if (field !== null) {
            IronCalc.setUpFormulaInput(field);
          }
        }}
        multiline
        placeholder="Type a number or =formula"
        onBeforeTextChange={(edit) => {
          if (!edit.proposedText.includes("\n")) {
            return edit.proposedText;
          }
          const typed = edit.proposedText.replaceAll("\n", "");
          // The input isn't touched inside its own edit callback.
          queueMicrotask(() => {
            input.current?.blur();
          });
          document.commit(typed).catch((error: unknown) => {
            console.error(error);
          });
          return edit.text;
        }}
        layout={{
          flex: 1,
          height: HEIGHT,
          paddingHorizontal: 8,
          paddingVertical: (HEIGHT - LINE_HEIGHT) / 2,
        }}
        style={{ background: PALETTE.HEADER, cornerRadius: 8 }}
      />
      <ToolbarButton
        title="Undo"
        isEnabled={state.canUndo}
        onPress={() => {
          document.undo().catch((error: unknown) => {
            console.error(error);
          });
        }}
      />
      <ToolbarButton
        title="Redo"
        isEnabled={state.canRedo}
        onPress={() => {
          document.redo().catch((error: unknown) => {
            console.error(error);
          });
        }}
      />
    </View>
  );
};

export default FormulaBar;
