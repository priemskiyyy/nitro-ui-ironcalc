// The C ABI of ironcalc_core, the Rust crate at the root of this repository. src/abi.rs documents each function, and
// its doc comments are the contract: keep the two in step.
//
// Sheets count from 0, as in IronCalc, and rows and columns from 1, as in Excel: A1 is row 1, column 1. Colours are
// 0xAARRGGBB, and 0, transparent, is none. Nothing locks: a workbook is used from one thread at a time.

#ifndef IRONCALC_CORE_H
#define IRONCALC_CORE_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

// The Swift module that imports this header builds with C++ interoperability, and the JNI bridge is C++, both of which
// would otherwise expect C++-mangled names that Rust doesn't export.
#ifdef __cplusplus
extern "C" {
#endif

/// A workbook, with every formula worked out, opaque to C.
typedef struct IronCalcWorkbook IronCalcWorkbook;

/// Bytes the caller frees with ironcalc_bytes_free. `data` is null when there are none.
typedef struct IronCalcBytes {
  uint8_t *_Nullable data;
  size_t length;
} IronCalcBytes;

/// How far a sheet's cells reach, from 1, and its frozen panes. A sheet with nothing in it reaches 1 by 1.
typedef struct IronCalcSheet {
  int32_t row_count;
  int32_t column_count;
  int32_t frozen_rows;
  int32_t frozen_columns;
  bool is_hidden;
} IronCalcSheet;

/// A block of cells, row after row, which the caller frees with ironcalc_cells_free. Each array has `count` entries,
/// and the cell at `index` has the UTF-8 text from `text_ends[index - 1]`, or 0 for the first, to `text_ends[index]` in
/// `text`. `kinds` says what each cell holds: 0 nothing, 1 a number, 2 text, 3 TRUE or FALSE, 4 an error such as
/// #DIV/0!. `colors` is the colour each cell's number format gives it, such as red for [Red], or 0.
typedef struct IronCalcCells {
  size_t count;
  uint8_t *_Nonnull text;
  size_t text_length;
  uint32_t *_Nonnull text_ends;
  int32_t *_Nonnull styles;
  uint8_t *_Nonnull kinds;
  uint32_t *_Nonnull colors;
} IronCalcCells;

/// One side of a cell's border: its colour, and how many points thick it is, 0 for no line.
typedef struct IronCalcLine {
  uint32_t color;
  uint8_t width;
} IronCalcLine;

/// How a cell looks. `horizontal` is 0 for by the cell's kind, as Excel's General does, 1 left, 2 centre, 3 right, and
/// `vertical` 0 bottom, 1 centre, 2 top. The font's size is in points.
typedef struct IronCalcStyle {
  uint32_t text_color;
  uint32_t fill_color;
  double font_size;
  bool is_bold;
  bool is_italic;
  bool is_underlined;
  bool is_struck_through;
  bool wraps_text;
  uint8_t horizontal;
  uint8_t vertical;
  IronCalcLine top;
  IronCalcLine right;
  IronCalcLine bottom;
  IronCalcLine left;
} IronCalcStyle;

/// Creates an empty workbook with one sheet, whose TODAY() and NOW() are in `timezone`, UTF-8 naming an IANA zone
/// such as "Europe/Berlin". Returns null for a zone IronCalc doesn't know, and writes why to `failure` unless it's
/// null. Destroy the workbook with ironcalc_workbook_destroy.
IronCalcWorkbook *_Nullable ironcalc_workbook_create(const uint8_t *_Nullable timezone, size_t timezone_length,
                                                     IronCalcBytes *_Nullable failure);

/// Opens the `length` bytes of an xlsx file at `xlsx`, and works out every formula, with TODAY() and NOW() in
/// `timezone`. Returns null for bytes IronCalc can't read as a workbook, and writes why to `failure` unless it's null.
/// Destroy the workbook with ironcalc_workbook_destroy.
IronCalcWorkbook *_Nullable ironcalc_workbook_open(const uint8_t *_Nullable xlsx, size_t length,
                                                   const uint8_t *_Nullable timezone, size_t timezone_length,
                                                   IronCalcBytes *_Nullable failure);

/// Destroys a workbook. Don't use it afterwards.
void ironcalc_workbook_destroy(IronCalcWorkbook *_Nonnull workbook);

/// How many sheets the workbook has, hidden ones included.
uint32_t ironcalc_workbook_sheet_count(const IronCalcWorkbook *_Nonnull workbook);

/// Writes how far the sheet at `sheet` reaches, and its frozen panes, to `found`, and returns true, or returns false
/// and leaves `found` alone past the last sheet.
bool ironcalc_workbook_sheet(const IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, IronCalcSheet *_Nonnull found);

/// The name of the sheet at `sheet`, in UTF-8, or null bytes past the last sheet.
IronCalcBytes ironcalc_workbook_sheet_name(const IronCalcWorkbook *_Nonnull workbook, uint32_t sheet);

/// The width of a column, in Excel's unit: how many digits of the workbook's font fit across it. Excel's default is
/// 8.43. 0 for a column or sheet that doesn't exist.
double ironcalc_workbook_column_width(const IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, int32_t column);

/// The height of a row, in points. 0 for a row or sheet that doesn't exist.
double ironcalc_workbook_row_height(const IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, int32_t row);

/// The cells of the sheet at `sheet` from `first_row` and `first_column`, `row_count` rows of `column_count` cells,
/// row after row. Cells past the edge of the sheet, or of a sheet that doesn't exist, come back empty, and a count
/// below 0 counts as 0. Each cell's style can be read with ironcalc_workbook_style from then on. Nothing else may use
/// the workbook during the call.
IronCalcCells ironcalc_workbook_cells(IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, int32_t first_row,
                                      int32_t first_column, int32_t row_count, int32_t column_count);

/// Frees cells from ironcalc_workbook_cells, as it returned them.
void ironcalc_cells_free(IronCalcCells cells);

/// Writes the style ironcalc_workbook_cells gave a cell to `found`, and returns true, or returns false and leaves
/// `found` alone for a style it hasn't given.
bool ironcalc_workbook_style(const IronCalcWorkbook *_Nonnull workbook, int32_t style, IronCalcStyle *_Nonnull found);

/// What was typed in a cell: its formula, with its =, or its value as it would be typed, in UTF-8. Empty bytes for an
/// empty cell, and null bytes for a cell or sheet that doesn't exist.
IronCalcBytes ironcalc_workbook_cell_input(const IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, int32_t row,
                                           int32_t column);

/// Puts the `length` bytes of UTF-8 at `input` in a cell, as if they were typed there, then works out every formula
/// again, and returns true. A formula that doesn't parse still goes in, and shows as an error, as in Excel. Returns
/// false for a cell or sheet that doesn't exist, and writes why to `failure` unless it's null. Nothing else may use
/// the workbook during the call.
bool ironcalc_workbook_set_input(IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, int32_t row, int32_t column,
                                 const uint8_t *_Nullable input, size_t length, IronCalcBytes *_Nullable failure);

/// Takes back the last change and puts the `length` bytes of UTF-8 at `input` in a cell in its place, then works out
/// every formula once, and returns true. Undo takes both back as one change: for a value dragged through many, as a
/// slider does. With no change to take back, it's ironcalc_workbook_set_input. Returns false for a cell or sheet that
/// doesn't exist, leaving the workbook as it was, and writes why to `failure` unless it's null. Nothing else may use
/// the workbook during the call.
bool ironcalc_workbook_replace_last_input(IronCalcWorkbook *_Nonnull workbook, uint32_t sheet, int32_t row,
                                          int32_t column, const uint8_t *_Nullable input, size_t length,
                                          IronCalcBytes *_Nullable failure);

/// Takes back the last change, and works out every formula again. Returns false when there's nothing to take back.
/// Nothing else may use the workbook during the call.
bool ironcalc_workbook_undo(IronCalcWorkbook *_Nonnull workbook);

/// Makes the last change taken back again, and works out every formula again. Returns false when there's nothing to
/// make again. Nothing else may use the workbook during the call.
bool ironcalc_workbook_redo(IronCalcWorkbook *_Nonnull workbook);

/// Whether there's a change to take back.
bool ironcalc_workbook_can_undo(const IronCalcWorkbook *_Nonnull workbook);

/// Whether there's a change taken back to make again.
bool ironcalc_workbook_can_redo(const IronCalcWorkbook *_Nonnull workbook);

/// The workbook as the bytes of an xlsx file. If IronCalc can't write it, the bytes are null, and why goes to
/// `failure` unless it's null.
IronCalcBytes ironcalc_workbook_xlsx(const IronCalcWorkbook *_Nonnull workbook, IronCalcBytes *_Nullable failure);

/// Frees bytes from any function here, as it returned them. Null bytes are left alone.
void ironcalc_bytes_free(IronCalcBytes bytes);

#ifdef __cplusplus
}
#endif

#endif
