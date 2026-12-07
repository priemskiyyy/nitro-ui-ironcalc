# nitro-ui-ironcalc

Open an Excel workbook on a phone, drag a number up or down, and every formula that depends on it updates as you drag, with no internet. [IronCalc](https://www.ironcalc.com), the spreadsheet engine written in Rust, runs inside a [NitroUI](https://nitro-ui.com) app on a thread of its own, the sheet scrolls as a native grid with the file's formatting, and Share hands back a real .xlsx with its formulas.

> [!WARNING]
> An experiment, not meant for apps in production. It's for NitroUI 0.3 on iOS and Android, NitroUI itself is in alpha, and so is IronCalc.

<img alt="The demo app on an iPhone simulator and an Android emulator, with the same household budget open and its monthly income, B3, selected. On the iPhone the income is 3,200.00 €, 904.31 € is left each month, 28.3% is saved and Goal met? says Yes. On Android the dial at the bottom, a ruler with a green needle captioned Drag to change B3, has dragged the income down to 2,650.00 €: 354.31 € is left, 13.4% is saved, Goal met? says Not yet, and the line under the dial says it recalculated in 0.1 ms and 13 cells changed." src="docs/ironcalc.png">

## Using it

It isn't on npm, as it's an experiment. To try it in an app, pack it from this repo, which builds the Rust library for iOS and Android first and needs the tools under [Build and test](#build-and-test), then add the tarball:

```sh
cd nitro-ui-ironcalc/package && npm pack
cd <your app> && pnpm add <path to>/nitro-ui-ironcalc/package/nitro-ui-ironcalc-0.1.0.tgz
```

Then run `nitro-ui prepare` (an app made with `create-nitro-ui` runs it on `pnpm install`) and rebuild the app. The tarball carries the Rust library built for iOS 16 and later, on devices and on simulators on Apple silicon, and for Android 8 and later, on arm64 phones and emulators and on x86_64 emulators, so the app itself needs no Rust.

```tsx
import { IronCalc } from "nitro-ui-ironcalc";

const { workbook, state } = await IronCalc.openWorkbook(path);
state.sheets[0]; // { name, rowCount, columnCount, frozenRows, frozenColumns, isHidden, columnWidths }

// Rows 1 to 32 of the first sheet, 8 columns: each cell's text as its number format shows it, its kind, its style.
const block = await workbook.cells(0, 1, 1, 32, 8);
block.texts[2 * 8 + 1]; // B3: "3,200.00 €"

// Every formula is worked out again. Undo and redo take an edit back and make it again.
await workbook.setInput(0, 3, 2, "4000");
await workbook.setInput(0, 3, 3, "=PMT(5%/12,360,-250000)");
await workbook.input(0, 19, 2); // "=$B$3-F17", as typed

// A number dragged through many values: each after the first replaces the one before, so one undo takes the drag back.
await workbook.setInput(0, 3, 2, "3250");
await workbook.replaceLastInput(0, 3, 2, "3300");

const file = await workbook.exportXlsx("Budget.xlsx");
await IronCalc.share(file.path);
```

Everything a workbook does runs on its own thread, one call at a time in the order they're asked for, and resolves on the main thread, so the grid asks only for the cells on screen and never waits on IronCalc. The module also has what an app around a workbook needs:

- **`IronCalc.pickWorkbook()`** shows the system's document picker for xlsx files and resolves with a copy's path, or nothing if it's cancelled.
- **`IronCalc.onReceivedFile(listener)`** hands over each workbook another app opens in this one, with "Open in" or Share, and the one that opened the app.
- **`IronCalc.setUpFormulaInput(input)`** turns off autocorrect, capital letters, smart quotes and smart dashes on a multiline `TextInput`, each of which would change a formula as it's typed. NitroUI's input has no event for Return, so the demo catches the newline Return types and commits there.
- **`IronCalc.pinToLeadingEdge(view)`** keeps a view in place while the horizontal `List` it's in scrolls sideways, for row numbers and frozen columns, since NitroUI 0.3 tells JavaScript nothing about scrolling.
- **`IronCalc.bundledFile(path)`** gives the path of a file in the app's bundle, or its assets on Android.

To receive files, the app declares the type. On iOS, in `Info.plist`:

```xml
<key>CFBundleDocumentTypes</key>
<array>
  <dict>
    <key>CFBundleTypeName</key>
    <string>Excel workbook</string>
    <key>CFBundleTypeRole</key>
    <string>Editor</string>
    <key>LSHandlerRank</key>
    <string>Alternate</string>
    <key>LSItemContentTypes</key>
    <array>
      <string>org.openxmlformats.spreadsheetml.sheet</string>
    </array>
  </dict>
</array>
```

and its scene delegate tells the module when iOS hands it files, without importing it:

```swift
final class SceneDelegate: NitroUISceneDelegate {
  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    NotificationCenter.default.post(name: Notification.Name("IronCalcReceivedFiles"), object: nil)
  }
}
```

On Android, `MainActivity` gets intent filters for `VIEW` and `SEND` with the MIME type `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. Sharing goes through a FileProvider, and NitroUI doesn't merge a module's manifest, so the app declares it inside `<application>`:

```xml
<provider android:name="androidx.core.content.FileProvider" android:authorities="${applicationId}.ironcalc" android:exported="false" android:grantUriPermissions="true">
  <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/ironcalc_files" />
</provider>
```

with the folder it shares in `res/xml/ironcalc_files.xml`:

```xml
<paths>
  <cache-path name="ironcalc" path="ironcalc/" />
</paths>
```

The demo's `example/ios` and `example/android` have all of it.

## What survives

IronCalc reads the file into its own model and writes a new one, so what it doesn't model is lost on export. Checked with `samples/features.xlsx`, written by openpyxl, exported by IronCalc and read again:

| Kept                                                                  | Lost                                     |
| --------------------------------------------------------------------- | ---------------------------------------- |
| Values, formulas, and formulas across sheets                          | Comments                                 |
| Named ranges                                                          | Charts and pictures                      |
| Number formats: currencies, percentages, dates, colours for negatives | Data validation, such as drop-down lists |
| Fonts, fills, borders and alignment                                   | Filters                                  |
| Column widths and frozen panes                                        | Sheet protection                         |
| Merged cells, links, hidden sheets, conditional formats               | Print settings                           |

The demo draws less than IronCalc keeps: italic, underlined and struck-through text show as plain, since NitroUI's text has none of them, merged cells aren't drawn as one, though the first one's text can run on over the rest, and conditional formats aren't drawn. Numbers opens IronCalc's exports with their values and formulas, a cross-sheet `SUMIF` over 10,000 rows included. openpyxl reads each sample's export back cell for cell, every formula with the value it was last worked out to, which Excel shows until it works the sheet out again. Excel itself and Google Sheets aren't checked yet.

## How it works

- **A thread for each workbook.** IronCalc never runs on the main thread or JavaScript's. Opening a workbook makes a serial queue on iOS, and an executor with one thread on Android, which ends once it's idle for 30 seconds. Reads, edits and exports run on it one at a time and resolve on the main thread.
- **Full recalculation.** IronCalc works out every formula again after each edit, and its evaluator replays deep chains of formulas instead of recursing, so it needs no big thread stack. On the 10,000-row sales sample that's 252 ms on a Galaxy A14, and TBD on an iPhone 17.
- **Only the cells on screen.** The grid reads 32 rows at a time, the page on screen and one either side, as one block: each cell's text as its number format shows it, its kind, its style's index and a colour the format gives, such as red for negatives. IronCalc builds each style once per workbook, and a block carries the styles its cells use, each once. After an edit, the pages on screen are read again, and the cells whose text, colour or style changed flash yellow.
- **The grid.** A horizontal NitroUI `List` holds the sheet as one item, and inside it a vertical `List` recycles the rows. NitroUI 0.3 has no scroll events, so the row numbers and frozen columns are pinned by native code that follows the list's offset, with key-value observing on iOS and a scroll listener on Android. Frozen rows sit above the vertical list. Gridlines are the gaps between cells.
- **Text that runs on.** Left-aligned text too long for its column runs on over the empty cells to its right, as in Excel, drawn over them while taps go through to them. NitroUI can't measure text, so its width is guessed from its letters, generously.
- **Formatting.** Number formats, the locale's separators and the format's colours come from IronCalc. Column widths come in Excel's unit, the width of a digit, and are scaled for a phone, as are fonts and row heights.
- **Panics.** A bug in IronCalc becomes an error the app shows, not a crash that loses the workbook: panics unwind and are caught at the C functions.

## On Android

The same Rust core, built as a static library for each ABI and linked into NitroUI's runtime, under the same TypeScript spec. Kotlin does what Swift does on iOS, and calls the core through a small JNI bridge. Text crosses as UTF-8 bytes, because JNI's own strings are in a modified UTF-8 that would mangle emoji. The demo's Release build has no `INTERNET` permission at all; only its debug build has it, for the dev server.

## The demo

- It opens the household budget, and the Open menu has three more samples, made by `scripts/make-samples.py` with made-up numbers: a loan of 300 monthly payments, a sales sheet of 10,000 rows with `XLOOKUP` and a `SUMIF` on another sheet, and one of each Excel feature. **From Files…** opens the system's picker.
- Tap a cell to select it, type a number or a formula in the formula bar, and Return puts it in the cell and moves down a row. The cells it changed flash. Undo and Redo sit beside the bar, and the line at the bottom says how long IronCalc took. Tapping that line runs the benchmark.
- A cell that holds a plain number brings up a dial in place of the sheet tabs, so the grid keeps its height and the formulas below stay in sight. Dragging it moves the number in steps of a twentieth of its size, 50 for 3,200 and 0.5% for 15%, and every formula is worked out again at each step. While IronCalc works one out, only the latest step waits, and one Undo takes the whole drag back.
- **Share** exports the workbook and opens the share sheet. The app opens workbooks other apps send it.
- It stays light and in portrait.

## Numbers

Measured in Release builds, with nothing else building or running; the iPhone 17's are still to come. Tapping the line at the bottom of the demo runs the benchmark: the sales sample opened 5 times, then a number in it changed 10 times, each worked out before the next, then the workbook exported 5 times. The table gives the medians. Scrolling is 10 flicks down its rows, with the frames counted by `dumpsys gfxinfo`, so on Android only.

|                                           | iPhone 17 | Galaxy A14 |
| ----------------------------------------- | --------: | ---------: |
| Opening the sales sample, 378 KB          |       TBD |     808 ms |
| A change in it, worked out                |       TBD |     252 ms |
| Exporting it                              |       TBD |     312 ms |
| Scrolling its 10,000 rows, frames on time |         — |        96% |

While it scrolls, most of a frame's work on the A14 is binding the rows that come in, about 5 ms each on the UI thread: 2 ms of that is NitroUI's list rendering its portal for every row it holds, whichever row is bound, and 2 ms is the row's cells.

### Size

IronCalc adds 7.3 MB to the iPhone app and 7.3 MB to the Android one, which stores its native libraries uncompressed. Compressed, as the stores send them, that's about 2.4 MB and 2.5 MB to download. Measured against the same demo in Release, for arm64, with the module taken out and a blank screen in place of the grid; the demo's JavaScript is 0.2 MB of it. Built for size rather than speed, IronCalc is 0.7 MB smaller and up to 11% slower, so it's built for speed.

## What's here

| Path             |                                                                                                                                                                                                                                           |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`, `tests/` | The Rust crate: a workbook (`workbook.rs`) and its C functions (`abi.rs`), tested through those functions.                                                                                                                                |
| `include/`       | The C header and module map that Swift imports as `IronCalcCore`.                                                                                                                                                                         |
| `samples/`       | The sample workbooks, which `scripts/make-samples.py` writes the same every run.                                                                                                                                                          |
| `package/`       | The Nitro module: its TypeScript spec (`src/`), the Swift (`ios/`) and the Kotlin and JNI (`android/`) that implement it, and `Package.swift`.                                                                                            |
| `example/`       | The demo app, with its iOS and Android projects, and the module's tests, which run inside it (`__tests__/`).                                                                                                                              |
| `scripts/`       | `build-ios.sh` builds the crate into `package/Frameworks/IronCalcCore.xcframework`, `build-android.sh` into `package/android/libs`, and `third-party-notices.mjs` lists what they link. `make-icon.swift` draws the demo's icon for both. |

## Build and test

Rust from [rustup](https://rustup.rs), Node 24, pnpm 10, [Bun](https://bun.sh) 1.4 (NitroUI's CLI runs on it), and Xcode for iOS, or JDK 17 and the Android SDK with its NDK, as Android Studio installs them, for Android.

```sh
rustup target add aarch64-apple-ios aarch64-apple-ios-sim
cargo test                     # the engine, through its C functions
cargo clippy --all-targets -- -D warnings
scripts/build-ios.sh           # the xcframework the module links
pnpm install                   # also generates the module's bindings, with nitro-ui prepare
pnpm typecheck && pnpm lint && pnpm format:check
cd example
pnpm ios --device <UDID> --release   # builds the demo and opens it on that simulator
pnpm test --device <UDID>            # the module's tests, inside the demo on that simulator
pnpm device <team ID>                # a Release build on the iPhone connected by cable
```

And for Android:

```sh
rustup target add aarch64-linux-android x86_64-linux-android
scripts/build-android.sh       # both ABIs; arm64-v8a alone for a phone, or an emulator on an Apple silicon Mac
cd example
pnpm android --device <serial> --release   # builds the demo and opens it on that phone or emulator
pnpm test:android --device <serial>        # the module's tests, inside the demo
```

`xcrun simctl list devices` lists simulators with their UDIDs, `adb devices` phones and emulators with their serials, and the team ID is in Xcode under Settings, Accounts. `npm pack` in `package/` builds the xcframework and the Android libraries first, then packs what an app installs. After changing Cargo.lock, `node scripts/third-party-notices.mjs` writes the package's notices again. `uv run scripts/make-samples.py` writes the samples again.

## License

MIT. IronCalc is MIT or Apache-2.0, the locale data it carries is Unicode's CLDR, under the Unicode License v3, and NitroUI is MIT. The package's `THIRD-PARTY-NOTICES.md` has every crate the library links, and its licence.
