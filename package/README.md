# nitro-ui-ironcalc

Open an Excel workbook in a [NitroUI](https://nitro-ui.com) app, change a number, and every formula that depends on it updates at once, with no internet. [IronCalc](https://www.ironcalc.com), the spreadsheet engine written in Rust, runs on a thread of its own, the app reads only the cells on screen, and an export is a real .xlsx with its formulas.

> [!WARNING]
> An experiment, not meant for apps in production. It's for NitroUI 0.3 on iOS and Android, NitroUI itself is in alpha, and so is IronCalc.

## Using it

It isn't on npm, as it's an experiment. Pack it from the repo with `npm pack` in `package/`, which builds the Rust library for iOS and Android first, then add the tarball to an app with `pnpm add <path to the tarball>`.

Then run `nitro-ui prepare` (an app made with `create-nitro-ui` runs it on `pnpm install`) and rebuild the app. The tarball carries the Rust library built for iOS 16 and later, on devices and on simulators on Apple silicon, and for Android 8 and later, on arm64 phones and emulators and on x86_64 emulators, so the app itself needs no Rust. To receive workbooks from other apps and share them, the app declares the xlsx type, and on Android a FileProvider, as the repo's README shows.

```tsx
import { IronCalc } from "nitro-ui-ironcalc";

const { workbook, state } = await IronCalc.openWorkbook(path);
const block = await workbook.cells(0, 1, 1, 32, 8); // texts as their number formats show them, kinds, styles
await workbook.setInput(0, 3, 2, "4000"); // every formula is worked out again
const file = await workbook.exportXlsx("Budget.xlsx");
await IronCalc.share(file.path);
```

## License

MIT. IronCalc is MIT or Apache-2.0, and `THIRD-PARTY-NOTICES.md` has every crate the library links, and its licence, with the Unicode License of the CLDR data IronCalc carries.
