internal import Foundation
internal import NitroModules

/// A workbook on a queue of its own. NitroUI calls it on the main thread, and it resolves there.
final class HybridWorkbook: HybridWorkbookSpec {
  /// IronCalc keeps every cell, its formula parsed, and the strings and styles of the file: roughly ten times the
  /// zipped file, for `memorySize`, so JavaScript's garbage collector knows a workbook is worth freeing.
  private static let bytesPerFileByte = 10

  private let engine: IronCalcEngine
  private let queue: DispatchQueue
  private let fileByteCount: Int

  init(engine: IronCalcEngine, queue: DispatchQueue, fileByteCount: Int) throws {
    self.engine = engine
    self.queue = queue
    self.fileByteCount = fileByteCount
    try super.init()
  }

  var memorySize: Int {
    fileByteCount * Self.bytesPerFileByte
  }

  func cells(
    sheet: Double,
    firstRow: Double,
    firstColumn: Double,
    rowCount: Double,
    columnCount: Double
  ) throws -> any Promise<CellBlock> {
    dispatchPrecondition(condition: .onQueue(.main))
    let sheet = try sheetIndex(sheet)
    let firstRow = try whole(firstRow, from: 1, "A first row")
    let firstColumn = try whole(firstColumn, from: 1, "A first column")
    let rowCount = try whole(rowCount, from: 0, "A count of rows")
    let columnCount = try whole(columnCount, from: 0, "A count of columns")
    return run(Promise___IronCalc__CellBlock.pending()) { engine in
      engine.cells(
        sheet: sheet,
        firstRow: firstRow,
        firstColumn: firstColumn,
        rowCount: rowCount,
        columnCount: columnCount
      )
    }
  }

  func input(sheet: Double, row: Double, column: Double) throws -> any Promise<String> {
    dispatchPrecondition(condition: .onQueue(.main))
    let sheet = try sheetIndex(sheet)
    let row = try whole(row, from: 1, "A row")
    let column = try whole(column, from: 1, "A column")
    return run(Promise_swift__String.pending()) { engine in
      engine.input(sheet: sheet, row: row, column: column)
    }
  }

  func setInput(sheet: Double, row: Double, column: Double, input: String) throws -> any Promise<WorkbookState> {
    dispatchPrecondition(condition: .onQueue(.main))
    let sheet = try sheetIndex(sheet)
    let row = try whole(row, from: 1, "A row")
    let column = try whole(column, from: 1, "A column")
    return change { engine in
      try engine.setInput(input, sheet: sheet, row: row, column: column)
    }
  }

  func replaceLastInput(sheet: Double, row: Double, column: Double, input: String) throws -> any Promise<WorkbookState> {
    dispatchPrecondition(condition: .onQueue(.main))
    let sheet = try sheetIndex(sheet)
    let row = try whole(row, from: 1, "A row")
    let column = try whole(column, from: 1, "A column")
    return change { engine in
      try engine.replaceLastInput(input, sheet: sheet, row: row, column: column)
    }
  }

  func undo() throws -> any Promise<WorkbookState> {
    dispatchPrecondition(condition: .onQueue(.main))
    return change { engine in engine.undo() }
  }

  func redo() throws -> any Promise<WorkbookState> {
    dispatchPrecondition(condition: .onQueue(.main))
    return change { engine in engine.redo() }
  }

  func exportXlsx(fileName: String) throws -> any Promise<XlsxFile> {
    dispatchPrecondition(condition: .onQueue(.main))
    guard !fileName.contains("/"), !fileName.hasPrefix("."), fileName.hasSuffix(".xlsx") else {
      throw RuntimeError("A workbook is saved with a plain file name ending in .xlsx, not \"\(fileName)\".")
    }
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent("ironcalc", isDirectory: true)
      .appendingPathComponent(fileName, isDirectory: false)
    return run(Promise___IronCalc__XlsxFile.pending()) { engine in
      let (xlsx, milliseconds) = try measure { try engine.xlsx() }
      try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
      try xlsx.write(to: file, options: .atomic)
      return XlsxFile(path: file.path, byteCount: Double(xlsx.count), milliseconds: milliseconds)
    }
  }

  /// Runs `work` on the workbook's queue, after every call before it, and settles `promise` with it on the main thread.
  private func run<Pending: Promise>(
    _ promise: Pending,
    _ work: @escaping (IronCalcEngine) throws -> Pending.T
  ) -> Pending {
    queue.async { [engine] in
      let result = Result { try work(engine) }
      DispatchQueue.main.async { promise.settle(with: result) }
    }
    return promise
  }

  /// Makes a change with `work`, which IronCalc follows by working out every formula again, and resolves with what the
  /// workbook has after it, and how long that took.
  private func change(_ work: @escaping (IronCalcEngine) throws -> Void) -> any Promise<WorkbookState> {
    run(Promise___IronCalc__WorkbookState.pending()) { engine in
      let ((), milliseconds) = try measure { try work(engine) }
      return engine.state(milliseconds: milliseconds)
    }
  }
}

/// `sheet` as IronCalcCore numbers sheets.
private func sheetIndex(_ sheet: Double) throws -> UInt32 {
  guard let index = UInt32(exactly: sheet) else {
    throw RuntimeError("A sheet is a whole number from 0, not \(sheet).")
  }
  return index
}

/// `value` as IronCalcCore numbers rows and columns, if it's a whole number from `minimum`.
private func whole(_ value: Double, from minimum: Int32, _ what: String) throws -> Int32 {
  guard let number = Int32(exactly: value), number >= minimum else {
    throw RuntimeError("\(what) is a whole number from \(minimum), not \(value).")
  }
  return number
}
