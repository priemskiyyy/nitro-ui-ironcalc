package com.margelo.nitro.ironcalc

import android.os.Handler
import android.os.Looper
import com.margelo.nitro.core.Promise
import com.margelo.nitro.renderer.AndroidHost
import java.io.File
import java.util.concurrent.ExecutorService
import kotlin.math.floor

/**
 * IronCalc keeps every cell, its formula parsed, and the strings and styles of the file: roughly ten times the zipped
 * file, for `memorySize`, so JavaScript's garbage collector knows a workbook is worth freeing.
 */
private const val BYTES_PER_FILE_BYTE = 10L

/** A workbook on a thread of its own. NitroUI calls it on the main thread, and it resolves there. */
class HybridWorkbook
internal constructor(
  private val engine: IronCalcEngine,
  private val thread: ExecutorService,
  private val fileByteCount: Int,
) : HybridWorkbookSpec() {
  private val main = Handler(Looper.getMainLooper())

  override val memorySize: Long
    get() = fileByteCount * BYTES_PER_FILE_BYTE

  override fun cells(
    sheet: Double,
    firstRow: Double,
    firstColumn: Double,
    rowCount: Double,
    columnCount: Double,
  ): Promise<CellBlock> {
    checkMainThread()
    val sheetIndex = whole(sheet, 0, "A sheet")
    val first = whole(firstRow, 1, "A first row")
    val firstAcross = whole(firstColumn, 1, "A first column")
    val rows = whole(rowCount, 0, "A count of rows")
    val columns = whole(columnCount, 0, "A count of columns")
    return run { engine -> engine.cells(sheetIndex, first, firstAcross, rows, columns) }
  }

  override fun input(sheet: Double, row: Double, column: Double): Promise<String> {
    checkMainThread()
    val sheetIndex = whole(sheet, 0, "A sheet")
    val rowNumber = whole(row, 1, "A row")
    val columnNumber = whole(column, 1, "A column")
    return run { engine -> engine.input(sheetIndex, rowNumber, columnNumber) }
  }

  override fun setInput(sheet: Double, row: Double, column: Double, input: String): Promise<WorkbookState> {
    checkMainThread()
    val sheetIndex = whole(sheet, 0, "A sheet")
    val rowNumber = whole(row, 1, "A row")
    val columnNumber = whole(column, 1, "A column")
    return change { engine -> engine.setInput(input, sheetIndex, rowNumber, columnNumber) }
  }

  override fun replaceLastInput(sheet: Double, row: Double, column: Double, input: String): Promise<WorkbookState> {
    checkMainThread()
    val sheetIndex = whole(sheet, 0, "A sheet")
    val rowNumber = whole(row, 1, "A row")
    val columnNumber = whole(column, 1, "A column")
    return change { engine -> engine.replaceLastInput(input, sheetIndex, rowNumber, columnNumber) }
  }

  override fun undo(): Promise<WorkbookState> {
    checkMainThread()
    return change(IronCalcEngine::undo)
  }

  override fun redo(): Promise<WorkbookState> {
    checkMainThread()
    return change(IronCalcEngine::redo)
  }

  override fun exportXlsx(fileName: String): Promise<XlsxFile> {
    checkMainThread()
    require(!fileName.contains('/') && !fileName.startsWith('.') && fileName.endsWith(".xlsx")) {
      "A workbook is saved with a plain file name ending in .xlsx, not \"$fileName\"."
    }
    val file = File(File(AndroidHost.context.cacheDir, SHARED_FOLDER), fileName)
    return run { engine ->
      val (xlsx, milliseconds) = measure { engine.xlsx() }
      checkNotNull(file.parentFile).mkdirs()
      file.writeBytes(xlsx)
      XlsxFile(path = file.path, byteCount = xlsx.size.toDouble(), milliseconds = milliseconds)
    }
  }

  /** Runs `work` on the workbook's thread, after every call before it, and settles with it on the main thread. */
  private fun <Value> run(work: (IronCalcEngine) -> Value): Promise<Value> {
    val promise = Promise<Value>()
    thread.execute {
      val result = runCatching { work(engine) }
      main.post { promise.settle(result) }
    }
    return promise
  }

  /**
   * Makes a change with `work`, which IronCalc follows by working out every formula again, and resolves with what the
   * workbook has after it, and how long that took.
   */
  private fun change(work: (IronCalcEngine) -> Unit): Promise<WorkbookState> = run { engine ->
    val (_, milliseconds) = measure { work(engine) }
    engine.state(milliseconds)
  }

  /** A workbook has no static methods, but nitrogen's bridge looks for a companion all the same. */
  companion object : HybridWorkbookSpec.Companion
}

/** `value` as IronCalcCore numbers sheets, rows and columns, if it's a whole number from `minimum`. */
private fun whole(value: Double, minimum: Int, what: String): Int {
  require(value >= minimum && value <= Int.MAX_VALUE && value == floor(value)) {
    "$what is a whole number from $minimum, not $value."
  }
  return value.toInt()
}
