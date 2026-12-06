package com.margelo.nitro.ironcalc

import androidx.annotation.Keep

/**
 * A block of cells as the JNI bridge hands it over, row after row. The cell at `index` has the UTF-8 text from
 * `textEnds[index - 1]`, or 0 for the first, to `textEnds[index]`. Colours are IronCalc's 0xAARRGGBB in an Int's bits.
 *
 * The JNI bridge builds it by name, which R8 would otherwise shorten or remove in a release build.
 */
@Keep
internal class NativeCells
@Keep
constructor(
  val text: ByteArray,
  val textEnds: IntArray,
  val styles: IntArray,
  val kinds: ByteArray,
  val colors: IntArray,
)
