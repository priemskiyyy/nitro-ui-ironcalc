package com.margelo.nitro.ironcalc

/** An IronCalcCore workbook, destroyed with this object. Only the workbook's thread uses it, one call at a time. */
internal class IronCalcEngine(xlsx: ByteArray, timezone: String) {
  private val workbook: Long

  init {
    val failure = arrayOfNulls<ByteArray>(1)
    workbook = IronCalcCore.open(xlsx, timezone.toByteArray(Charsets.UTF_8), failure)
    check(workbook != 0L) { failure.message ?: "IronCalc couldn't open the file, and didn't say why." }
  }

  fun state(milliseconds: Double): WorkbookState =
    WorkbookState(
      sheets = (0 until IronCalcCore.sheetCount(workbook)).mapNotNull(::sheet).toTypedArray(),
      canUndo = IronCalcCore.canUndo(workbook),
      canRedo = IronCalcCore.canRedo(workbook),
      milliseconds = milliseconds,
    )

  private fun sheet(index: Int): SheetSummary? {
    val (rowCount, columnCount, frozenRows, frozenColumns, isHidden) = IronCalcCore.sheet(workbook, index) ?: return null
    return SheetSummary(
      name = IronCalcCore.sheetName(workbook, index)?.toString(Charsets.UTF_8) ?: "",
      rowCount = rowCount.toDouble(),
      columnCount = columnCount.toDouble(),
      frozenRows = frozenRows.toDouble(),
      frozenColumns = frozenColumns.toDouble(),
      isHidden = isHidden == 1,
      columnWidths = DoubleArray(columnCount) { IronCalcCore.columnWidth(workbook, index, it + 1) },
    )
  }

  fun cells(sheet: Int, firstRow: Int, firstColumn: Int, rowCount: Int, columnCount: Int): CellBlock {
    val (cells, milliseconds) =
      measure { IronCalcCore.cells(workbook, sheet, firstRow, firstColumn, rowCount, columnCount) }
    val count = cells.textEnds.size
    val texts =
      Array(count) { index ->
        val start = if (index == 0) 0 else cells.textEnds[index - 1]
        String(cells.text, start, cells.textEnds[index] - start, Charsets.UTF_8)
      }
    return CellBlock(
      sheet = sheet.toDouble(),
      firstRow = firstRow.toDouble(),
      firstColumn = firstColumn.toDouble(),
      rowCount = rowCount.toDouble(),
      columnCount = columnCount.toDouble(),
      texts = texts,
      kinds = Array(count) { CellKind.entries.getOrNull(cells.kinds[it].toInt()) ?: CellKind.EMPTY },
      styleIndexes = DoubleArray(count) { cells.styles[it].toDouble() },
      styles = cells.styles.distinct().mapNotNull(::style).toTypedArray(),
      colors = DoubleArray(count) { rgba(cells.colors[it]) },
      rowHeights = DoubleArray(rowCount) { IronCalcCore.rowHeight(workbook, sheet, firstRow + it) },
      milliseconds = milliseconds,
    )
  }

  private fun style(index: Int): CellStyle? {
    val style = IronCalcCore.style(workbook, index) ?: return null
    val borders = List(4) { BorderLine(rgba(style.borderColors[it]), style.borderWidths[it].toDouble()) }
    return CellStyle(
      index = index.toDouble(),
      textColor = optionalRgba(style.textColor),
      fillColor = optionalRgba(style.fillColor),
      fontSize = style.fontSize,
      isBold = style.isBold,
      isItalic = style.isItalic,
      isUnderlined = style.isUnderlined,
      isStruckThrough = style.isStruckThrough,
      wrapsText = style.wrapsText,
      // Nitro numbers each union's values in the order the spec lists them, which is the order IronCalcCore's are.
      horizontal = HorizontalAlignment.entries.getOrNull(style.horizontal) ?: HorizontalAlignment.GENERAL,
      vertical = VerticalAlignment.entries.getOrNull(style.vertical) ?: VerticalAlignment.BOTTOM,
      top = borders[0],
      right = borders[1],
      bottom = borders[2],
      left = borders[3],
    )
  }

  fun input(sheet: Int, row: Int, column: Int): String =
    IronCalcCore.input(workbook, sheet, row, column)?.toString(Charsets.UTF_8) ?: ""

  fun setInput(input: String, sheet: Int, row: Int, column: Int) {
    put(input, sheet, row, column, IronCalcCore::setInput)
  }

  fun replaceLastInput(input: String, sheet: Int, row: Int, column: Int) {
    put(input, sheet, row, column, IronCalcCore::replaceLastInput)
  }

  private fun put(
    input: String,
    sheet: Int,
    row: Int,
    column: Int,
    putInput: (Long, Int, Int, Int, ByteArray, Array<ByteArray?>) -> Boolean,
  ) {
    val failure = arrayOfNulls<ByteArray>(1)
    val didSet = putInput(workbook, sheet, row, column, input.toByteArray(Charsets.UTF_8), failure)
    check(didSet) { failure.message ?: "IronCalc couldn't change the cell, and didn't say why." }
  }

  fun undo() {
    IronCalcCore.undo(workbook)
  }

  fun redo() {
    IronCalcCore.redo(workbook)
  }

  fun xlsx(): ByteArray {
    val failure = arrayOfNulls<ByteArray>(1)
    return checkNotNull(IronCalcCore.xlsx(workbook, failure)) {
      failure.message ?: "IronCalc couldn't write the workbook, and didn't say why."
    }
  }

  protected fun finalize() {
    IronCalcCore.destroy(workbook)
  }
}

/** Why IronCalc failed, from the array of one it wrote to. */
private val Array<ByteArray?>.message: String?
  get() = first()?.toString(Charsets.UTF_8)

/** IronCalcCore's 0xAARRGGBB, in an Int's bits, as NitroUI's 0xRRGGBBAA. */
private fun rgba(argb: Int): Double = ((argb shl 8) or (argb ushr 24)).toUInt().toDouble()

/** A colour, or null for IronCalcCore's 0, which is none. */
private fun optionalRgba(argb: Int): Double? = if (argb == 0) null else rgba(argb)
