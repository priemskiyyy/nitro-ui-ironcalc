# Working on nitro-ui-ironcalc

Read the README first: it says what each folder holds and how to build and test.

## Checks

Run what covers the change before calling it done:

- Rust: `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test`. After changing the crate, `scripts/build-ios.sh` and `scripts/build-android.sh`, since the module links the built libraries, not the source.
- TypeScript: `pnpm typecheck`, `pnpm lint`, `pnpm format:check` from the root.
- Swift and Kotlin: build the demo for iOS (`cd example && pnpm exec nitro-ui ios --build-only`) with no warnings from `app-ironcalc`, and for Android (`pnpm exec nitro-ui android --build-only --abi arm64-v8a`), then run the in-app tests on a simulator (`pnpm test --device <UDID>`) and an emulator (`pnpm test:android --device <serial>`).
- A new test has to fail first: break the code it covers and watch it fail.
- After changing Cargo.lock, run `node scripts/third-party-notices.mjs`: CI checks the notices are current. After changing `scripts/make-samples.py`, run `uv run scripts/make-samples.py`, and run it twice to see the files come out the same. After changing `scripts/make-icon.swift`, run `swift scripts/make-icon.swift`, which draws the icon for both platforms.

## Style

- Comments say why, not what. Names are full words, and booleans start with is, has, should, can, was or did.
- No switch, no else-if chains: early returns, and an if-chain over a union ends in `assertUnreachable`. No `??=`, `||=` or `&&=`, no `readonly`, and union values are UPPER_CASE.
- TypeScript: one component per file, typed `React.FunctionComponent<Props>` and exported as default; hooks first, then guards, then one return. No `useMemo`, `useCallback` or `memo`, since NitroUI runs the React Compiler. Imports from `src` are absolute, like `hooks/useCellPage`.
- Rust: clippy's pedantic lints, every `allow` says why, and every `unsafe` block has a `// SAFETY:` comment. Tests go through the C functions only, and their names are sentences.
- Swift follows the Nitro module rules: `final` classes, one type per file, extensions in `Type+name.swift`, and UIKit only on the main thread. IronCalc runs only on a workbook's own thread, never on the main thread or JavaScript's.
- Commit messages are one plain sentence, with a body that says why.
