package com.margelo.nitro.ironcalc

import androidx.annotation.Keep

/**
 * A style as the JNI bridge hands it over. Colours are IronCalc's 0xAARRGGBB in an Int's bits, and 0 for none.
 * `horizontal` and `vertical` count as IronCalc's header says, and the borders go top, right, bottom, left.
 *
 * The JNI bridge builds it by name, which R8 would otherwise shorten or remove in a release build.
 */
@Keep
internal class NativeStyle
@Keep
constructor(
  val textColor: Int,
  val fillColor: Int,
  val fontSize: Double,
  val isBold: Boolean,
  val isItalic: Boolean,
  val isUnderlined: Boolean,
  val isStruckThrough: Boolean,
  val wrapsText: Boolean,
  val horizontal: Int,
  val vertical: Int,
  val borderColors: IntArray,
  val borderWidths: IntArray,
)
