package com.margelo.nitro.ironcalc

/**
 * ironcalc_core's C functions, through the JNI bridge in android/jni. A workbook is a handle that only these functions
 * read. Text crosses as UTF-8 bytes, since JNI's own strings are a modified UTF-8 that mangles emoji. Functions that
 * can fail put why, as UTF-8, in `failure`, an array of one.
 */
internal object IronCalcCore {
  /** A workbook opened from the bytes of an xlsx file, or 0 if IronCalc can't read them. */
  @JvmStatic external fun open(xlsx: ByteArray, timezone: ByteArray, failure: Array<ByteArray?>): Long

  @JvmStatic external fun destroy(workbook: Long)

  @JvmStatic external fun sheetCount(workbook: Long): Int

  /** The sheet's row count, column count, frozen rows, frozen columns, and 1 if it's hidden, or null past the last. */
  @JvmStatic external fun sheet(workbook: Long, sheet: Int): IntArray?

  @JvmStatic external fun sheetName(workbook: Long, sheet: Int): ByteArray?

  @JvmStatic external fun columnWidth(workbook: Long, sheet: Int, column: Int): Double

  @JvmStatic external fun rowHeight(workbook: Long, sheet: Int, row: Int): Double

  @JvmStatic
  external fun cells(workbook: Long, sheet: Int, firstRow: Int, firstColumn: Int, rowCount: Int, columnCount: Int):
    NativeCells

  /** A style `cells` gave a cell, or null for one it hasn't given. */
  @JvmStatic external fun style(workbook: Long, index: Int): NativeStyle?

  /** What was typed in a cell, or null for no such cell. */
  @JvmStatic external fun input(workbook: Long, sheet: Int, row: Int, column: Int): ByteArray?

  @JvmStatic
  external fun setInput(
    workbook: Long,
    sheet: Int,
    row: Int,
    column: Int,
    input: ByteArray,
    failure: Array<ByteArray?>,
  ): Boolean

  @JvmStatic
  external fun replaceLastInput(
    workbook: Long,
    sheet: Int,
    row: Int,
    column: Int,
    input: ByteArray,
    failure: Array<ByteArray?>,
  ): Boolean

  @JvmStatic external fun undo(workbook: Long): Boolean

  @JvmStatic external fun redo(workbook: Long): Boolean

  @JvmStatic external fun canUndo(workbook: Long): Boolean

  @JvmStatic external fun canRedo(workbook: Long): Boolean

  /** The workbook as an xlsx file, or null if IronCalc can't write it. */
  @JvmStatic external fun xlsx(workbook: Long, failure: Array<ByteArray?>): ByteArray?
}
