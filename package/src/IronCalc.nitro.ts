import { Android, type HybridObject, iOS } from "nitro-core";
import type { TextInput, View } from "nitro-ui-renderer/hybrids";

import type { Workbook, WorkbookState } from "./Workbook.nitro";

/** A workbook just opened, with what it has. */
export type OpenedWorkbook = {
  workbook: Workbook;
  state: WorkbookState;
  /** The size of the file it was opened from. */
  byteCount: number;
};

/** IronCalc, the spreadsheet engine, on the phone: Excel workbooks, and what an app needs to open and share them. */
@iOS({ language: "swift", implementation: { className: "HybridIronCalc" } })
@Android({
  language: "kotlin",
  implementation: { className: "HybridIronCalc" },
})
export declare class IronCalc extends HybridObject {
  /**
   * Opens the xlsx file at `path` on a thread of its own, and works out every formula, with `TODAY()` and `NOW()` in
   * the phone's timezone.
   *
   * @throws If there's no file at `path`, or IronCalc can't read it as a workbook.
   */
  static openWorkbook(path: string): Promise<OpenedWorkbook>;

  /**
   * Shows the system's document picker for xlsx files, and copies the one picked to a temporary folder. Resolves with
   * the copy's path, or with nothing if the picker was cancelled.
   */
  static pickWorkbook(): Promise<string | undefined>;

  /**
   * The full path of a file bundled with the app, from its `path` inside the app's bundle on iOS, or inside its assets
   * on Android, which are copied to the cache first, since they aren't files.
   *
   * @throws If the app has no such file.
   */
  static bundledFile(path: string): string;

  /**
   * Calls `listener` with the path of each xlsx file another app opens in this one, as "Open in" or "Share" does, and
   * at once with one that opened the app. Each file is copied to a temporary folder first. A new listener replaces the
   * one before.
   *
   * On iOS, the app declares the xlsx type in its Info.plist and tells the module about each file its scene delegate
   * is given, as the README shows. On Android, it declares an intent filter for the xlsx MIME type.
   */
  static onReceivedFile(listener: (path: string) => void): void;

  /**
   * Makes a multiline `TextInput` fit for typing formulas: no autocorrection, capital letters, smart quotes or smart
   * dashes, each of which would change a formula as it's typed, such as a straight quote turned curly. On iOS its
   * Return key says Done. NitroUI's input has no event for Return, so the app catches the newline Return types.
   *
   * @throws If the input isn't multiline.
   */
  static setUpFormulaInput(input: TextInput): void;

  /**
   * Opens the share sheet for the file at `path`, such as one `Workbook.exportXlsx` wrote, so it can be sent, saved or
   * opened in another app. Resolves once the sheet is up on iOS, and once the system's chooser is asked for on
   * Android.
   *
   * On Android, another app reads the file through the app's FileProvider, with the authority
   * `<applicationId>.ironcalc`, which shares the `ironcalc` folder of the cache that `exportXlsx` writes to.
   *
   * @throws If there's no file at `path`, or on Android, if it's outside the folder the FileProvider shares.
   */
  static share(path: string): Promise<void>;

  /**
   * Keeps `view` where it is on screen while the horizontally scrolling `List` it's in scrolls sideways, as Excel
   * keeps frozen columns and row numbers. NitroUI 0.3 tells JavaScript nothing about scrolling, so the native side
   * follows the list. The cells that scroll under the view come before it among its siblings, so it's drawn and
   * tapped above them. A view outside a horizontal `List` stays where it is, and one that's gone is let go.
   */
  static pinToLeadingEdge(view: View): void;
}

export * from "#nitro/IronCalc";
