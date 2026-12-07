internal import Foundation
internal import IronCalcCore
internal import NitroModules

/// An IronCalcCore workbook, destroyed with this object. Only the workbook's queue uses it, one call at a time.
final class IronCalcEngine {
  private static let kinds: [CellKind] = [.empty, .number, .text, .boolean, .error]
  private static let horizontals: [HorizontalAlignment] = [.general, .left, .center, .right]
  private static let verticals: [VerticalAlignment] = [.bottom, .center, .top]

  /// `ironcalc_workbook_set_input` or `ironcalc_workbook_replace_last_input`.
  private typealias PutInput = (
    OpaquePointer, UInt32, Int32, Int32, UnsafePointer<UInt8>?, Int, UnsafeMutablePointer<IronCalcBytes>?
  ) -> Bool

  private let workbook: OpaquePointer

  /// Opens the xlsx file in `xlsx`, and works out every formula, with `TODAY()` and `NOW()` in `timezone`.
  init(xlsx: Data, timezone: String) throws {
    var failure = IronCalcBytes()
    var timezone = timezone
    let opened = xlsx.withUnsafeBytes { xlsx in
      timezone.withUTF8 { timezone in
        ironcalc_workbook_open(
          xlsx.bindMemory(to: UInt8.self).baseAddress,
          xlsx.count,
          timezone.baseAddress,
          timezone.count,
          &failure
        )
      }
    }
    guard let opened else {
      throw RuntimeError(Self.take(failure) ?? "IronCalc couldn't open the file, and didn't say why.")
    }
    workbook = opened
  }

  deinit {
    ironcalc_workbook_destroy(workbook)
  }

  func state(milliseconds: Double) -> WorkbookState {
    let sheets = (0..<ironcalc_workbook_sheet_count(workbook)).compactMap(sheet)
    return WorkbookState(
      sheets: sheets,
      canUndo: ironcalc_workbook_can_undo(workbook),
      canRedo: ironcalc_workbook_can_redo(workbook),
      milliseconds: milliseconds
    )
  }

  private func sheet(at index: UInt32) -> SheetSummary? {
    var found = IronCalcSheet()
    guard ironcalc_workbook_sheet(workbook, index, &found) else {
      return nil
    }
    return SheetSummary(
      name: Self.take(ironcalc_workbook_sheet_name(workbook, index)) ?? "",
      rowCount: Double(found.row_count),
      columnCount: Double(found.column_count),
      frozenRows: Double(found.frozen_rows),
      frozenColumns: Double(found.frozen_columns),
      isHidden: found.is_hidden,
      columnWidths: (0..<found.column_count).map { ironcalc_workbook_column_width(workbook, index, $0 + 1) }
    )
  }

  func cells(sheet: UInt32, firstRow: Int32, firstColumn: Int32, rowCount: Int32, columnCount: Int32) -> CellBlock {
    let (cells, milliseconds) = measure {
      ironcalc_workbook_cells(workbook, sheet, firstRow, firstColumn, rowCount, columnCount)
    }
    defer { ironcalc_cells_free(cells) }
    let text = UnsafeBufferPointer(start: cells.text, count: cells.text_length)
    var texts: [String] = []
    texts.reserveCapacity(cells.count)
    var start = 0
    for end in UnsafeBufferPointer(start: cells.text_ends, count: cells.count).map(Int.init) {
      texts.append(String(decoding: UnsafeBufferPointer(rebasing: text[start..<end]), as: UTF8.self))
      start = end
    }
    let styleIndexes = Array(UnsafeBufferPointer(start: cells.styles, count: cells.count))
    return CellBlock(
      sheet: Double(sheet),
      firstRow: Double(firstRow),
      firstColumn: Double(firstColumn),
      rowCount: Double(rowCount),
      columnCount: Double(columnCount),
      texts: texts,
      kinds: UnsafeBufferPointer(start: cells.kinds, count: cells.count).map { Self.kinds[safe: $0] ?? .empty },
      styleIndexes: styleIndexes.map(Double.init),
      styles: Set(styleIndexes).compactMap(style),
      colors: UnsafeBufferPointer(start: cells.colors, count: cells.count).map { Double(rgba($0)) },
      rowHeights: (0..<rowCount).map { ironcalc_workbook_row_height(workbook, sheet, firstRow + $0) },
      milliseconds: milliseconds
    )
  }

  private func style(_ index: Int32) -> CellStyle? {
    var found = IronCalcStyle()
    guard ironcalc_workbook_style(workbook, index, &found) else {
      return nil
    }
    return CellStyle(
      index: Double(index),
      textColor: optionalRgba(found.text_color),
      fillColor: optionalRgba(found.fill_color),
      fontSize: found.font_size,
      isBold: found.is_bold,
      isItalic: found.is_italic,
      isUnderlined: found.is_underlined,
      isStruckThrough: found.is_struck_through,
      wrapsText: found.wraps_text,
      horizontal: Self.horizontals[safe: found.horizontal] ?? .general,
      vertical: Self.verticals[safe: found.vertical] ?? .bottom,
      top: borderLine(found.top),
      right: borderLine(found.right),
      bottom: borderLine(found.bottom),
      left: borderLine(found.left)
    )
  }

  func input(sheet: UInt32, row: Int32, column: Int32) -> String {
    Self.take(ironcalc_workbook_cell_input(workbook, sheet, row, column)) ?? ""
  }

  func setInput(_ input: String, sheet: UInt32, row: Int32, column: Int32) throws {
    try put(input, sheet: sheet, row: row, column: column, with: ironcalc_workbook_set_input)
  }

  func replaceLastInput(_ input: String, sheet: UInt32, row: Int32, column: Int32) throws {
    try put(input, sheet: sheet, row: row, column: column, with: ironcalc_workbook_replace_last_input)
  }

  private func put(
    _ input: String,
    sheet: UInt32,
    row: Int32,
    column: Int32,
    with putInput: PutInput
  ) throws {
    var failure = IronCalcBytes()
    var input = input
    let didSet = input.withUTF8 { input in
      putInput(workbook, sheet, row, column, input.baseAddress, input.count, &failure)
    }
    guard didSet else {
      throw RuntimeError(Self.take(failure) ?? "IronCalc couldn't change the cell, and didn't say why.")
    }
  }

  func undo() {
    ironcalc_workbook_undo(workbook)
  }

  func redo() {
    ironcalc_workbook_redo(workbook)
  }

  func xlsx() throws -> Data {
    var failure = IronCalcBytes()
    let bytes = ironcalc_workbook_xlsx(workbook, &failure)
    guard let data = bytes.data else {
      throw RuntimeError(Self.take(failure) ?? "IronCalc couldn't write the workbook, and didn't say why.")
    }
    defer { ironcalc_bytes_free(bytes) }
    return Data(bytes: data, count: bytes.length)
  }

  /// The UTF-8 in `bytes` as a string, freeing them, or nil for null bytes.
  private static func take(_ bytes: IronCalcBytes) -> String? {
    guard let data = bytes.data else {
      return nil
    }
    defer { ironcalc_bytes_free(bytes) }
    return String(decoding: UnsafeBufferPointer(start: data, count: bytes.length), as: UTF8.self)
  }
}

/// IronCalcCore's 0xAARRGGBB as NitroUI's 0xRRGGBBAA.
private func rgba(_ argb: UInt32) -> UInt32 {
  (argb << 8) | (argb >> 24)
}

/// A colour, or nil for IronCalcCore's 0, which is none.
private func optionalRgba(_ argb: UInt32) -> Double? {
  argb == 0 ? nil : Double(rgba(argb))
}

private func borderLine(_ line: IronCalcLine) -> BorderLine {
  BorderLine(color: Double(rgba(line.color)), width: Double(line.width))
}
