#!/usr/bin/env bash
# Builds ironcalc_core for iOS devices and the simulator on Apple silicon, into the xcframework package/Package.swift
# links. The framework carries include/, with the C header and a module map, so Swift imports the library as
# IronCalcCore. An Intel Mac's simulator would need x86_64-apple-ios too, lipoed with the arm64 simulator library.
#
# The library is built on its own, as a staticlib: built alongside the rlib the tests use, it would skip link-time
# optimisation. The debug information Rust's standard library comes with is stripped.
#
#   scripts/build-ios.sh
set -euo pipefail
cd "$(dirname "$0")/.."
command -v cargo > /dev/null || source "$HOME/.cargo/env"
library=libironcalc_core.a
output=package/Frameworks/IronCalcCore.xcframework
for target in aarch64-apple-ios aarch64-apple-ios-sim; do
  IPHONEOS_DEPLOYMENT_TARGET=16.0 cargo rustc --release --quiet --lib --crate-type staticlib --target "$target"
  xcrun strip -S "target/$target/release/$library"
done
rm -rf "$output"
xcodebuild -create-xcframework \
  -library target/aarch64-apple-ios/release/$library -headers include \
  -library target/aarch64-apple-ios-sim/release/$library -headers include \
  -output "$output" > /dev/null
du -sh "$output"/*/
