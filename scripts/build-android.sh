#!/usr/bin/env bash
# Builds ironcalc_core for Android, as package/android/nitro-ui.cmake links it: a static library for each of the ABIs
# NitroUI builds, arm64-v8a for phones and x86_64 for the emulator.
#
# The JNI bridge in package/android/jni includes the C header, which is copied next to the libraries.
#
# The library is built on its own, as a staticlib: built alongside the rlib the tests use, it would skip link-time
# optimisation. The debug information and the LLVM bitcode Rust's prebuilt libraries come with are stripped, with the
# NDK's llvm-objcopy.
#
#   scripts/build-android.sh             # both ABIs, as the package ships
#   scripts/build-android.sh arm64-v8a   # one, such as for a phone, or an emulator on an Apple silicon Mac
set -euo pipefail
cd "$(dirname "$0")/.."
command -v cargo > /dev/null || source "$HOME/.cargo/env"
sdk=${ANDROID_HOME:-$HOME/Library/Android/sdk}
ndk=${ANDROID_NDK_HOME:-}
# Without ANDROID_NDK_HOME, the newest NDK the SDK has. A missing folder ends in the message below, not in find's.
if [ -z "$ndk" ] && [ -d "$sdk/ndk" ]; then
  ndk=$(find "$sdk/ndk" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
fi
tools=
if [ -n "$ndk" ] && [ -d "$ndk/toolchains/llvm/prebuilt" ]; then
  tools=$(find "$ndk/toolchains/llvm/prebuilt" -mindepth 2 -maxdepth 2 -type d -name bin | head -1)
fi
if [ -z "$tools" ] || [ ! -x "$tools/llvm-objcopy" ]; then
  echo "No LLVM tools in the NDK at ${ndk:-$sdk/ndk}: set ANDROID_NDK_HOME" >&2
  exit 1
fi
library=libironcalc_core.a
wanted=" ${*:-arm64-v8a x86_64} "
for pair in aarch64-linux-android:arm64-v8a x86_64-linux-android:x86_64; do
  target=${pair%%:*}
  abi=${pair##*:}
  [[ $wanted == *" $abi "* ]] || continue
  variable=${target//-/_}
  export "CC_$variable=$tools/${target}26-clang" "AR_$variable=$tools/llvm-ar"
  cargo rustc --release --quiet --lib --crate-type staticlib --target "$target"
  mkdir -p "package/android/libs/$abi"
  "$tools/llvm-objcopy" --strip-debug --remove-section=.llvmbc --remove-section=.llvmcmd \
    "target/$target/release/$library" "package/android/libs/$abi/$library"
done
mkdir -p package/android/libs/include
cp include/ironcalc_core.h package/android/libs/include/
du -sh package/android/libs/*/
