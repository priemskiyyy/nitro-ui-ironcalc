//! The C functions Swift and the JNI bridge call.
//!
//! A workbook lives as long as the screen that shows it. Swift and Kotlin use each one from a single thread of its
//! own, so nothing here locks: each function says what else may use the workbook during the call. Sheets count from
//! 0, as in IronCalc, and rows and columns from 1, as in Excel: A1 is row 1, column 1.

use std::ptr;
use std::slice;

use crate::workbook::{CellStyle, Cells, Line, Workbook};

/// A workbook, with every formula worked out. C sees it only through a pointer.
pub struct IronCalcWorkbook(Workbook);

/// Bytes the caller frees with `ironcalc_bytes_free`.
#[repr(C)]
pub struct IronCalcBytes {
    /// The bytes, or null when there are none.
    pub data: *mut u8,
    /// How many bytes `data` has.
    pub length: usize,
}

/// How far a sheet's cells reach, and its frozen panes.
#[repr(C)]
pub struct IronCalcSheet {
    /// The last row that holds anything, from 1: a sheet with nothing in it reaches row 1.
    pub row_count: i32,
    /// The last column that holds anything, from 1.
    pub column_count: i32,
    /// How many rows at the top stay put while the rest scroll.
    pub frozen_rows: i32,
    /// How many columns at the left stay put while the rest scroll.
    pub frozen_columns: i32,
    /// Whether Excel hides the sheet's tab.
    pub is_hidden: bool,
}

/// A block of cells, row after row, which the caller frees with `ironcalc_cells_free`. Each array has `count`
/// entries, one for each cell, and the cell at `index` has the text from `text_ends[index - 1]`, or 0 for the first,
/// to `text_ends[index]` in `text`.
#[repr(C)]
pub struct IronCalcCells {
    /// How many cells there are.
    pub count: usize,
    /// Every cell's text as its number format shows it, one after another, in UTF-8.
    pub text: *mut u8,
    /// How many bytes `text` has.
    pub text_length: usize,
    /// Where each cell's text ends in `text`.
    pub text_ends: *mut u32,
    /// Each cell's style, for `ironcalc_workbook_style`.
    pub styles: *mut i32,
    /// What each cell holds: 0 nothing, 1 a number, 2 text, 3 TRUE or FALSE, 4 an error such as #DIV/0!.
    pub kinds: *mut u8,
    /// The colour each cell's number format gives it, as `0xAARRGGBB`, such as red for `[Red]`, or 0 for none.
    pub colors: *mut u32,
}

/// One side of a cell's border.
#[repr(C)]
pub struct IronCalcLine {
    /// The line's colour, as `0xAARRGGBB`.
    pub color: u32,
    /// How many points thick it is: 0 for no line.
    pub width: u8,
}

/// How a cell looks. A colour of 0, transparent, is none: the app's own text colour, or no fill.
#[repr(C)]
// Excel's fonts have each of these on or off, and C reads them as they're laid out.
#[allow(clippy::struct_excessive_bools)]
pub struct IronCalcStyle {
    /// The text's colour, as `0xAARRGGBB`.
    pub text_color: u32,
    /// The cell's fill, as `0xAARRGGBB`.
    pub fill_color: u32,
    /// The font's size, in points.
    pub font_size: f64,
    /// Whether the text is bold.
    pub is_bold: bool,
    /// Whether the text is italic.
    pub is_italic: bool,
    /// Whether the text is underlined.
    pub is_underlined: bool,
    /// Whether the text is struck through.
    pub is_struck_through: bool,
    /// Whether long text wraps onto more lines rather than running past the cell.
    pub wraps_text: bool,
    /// Across the cell: 0 by the cell's kind, as Excel's General does, 1 left, 2 centre, 3 right.
    pub horizontal: u8,
    /// Up and down the cell: 0 bottom, 1 centre, 2 top.
    pub vertical: u8,
    /// The cell's border, side by side.
    pub top: IronCalcLine,
    /// The right side.
    pub right: IronCalcLine,
    /// The bottom side.
    pub bottom: IronCalcLine,
    /// The left side.
    pub left: IronCalcLine,
}

/// Creates an empty workbook with one sheet, whose `TODAY()` and `NOW()` are in `timezone`, `timezone_length` bytes of
/// UTF-8 naming an IANA zone such as "Europe/Berlin". Returns null for a zone IronCalc doesn't know, and writes why to
/// `failure` unless it's null. Destroy the workbook with `ironcalc_workbook_destroy`.
///
/// # Safety
///
/// `timezone` must point to `timezone_length` bytes, unless `timezone_length` is 0. `failure` must be null or point to
/// an `IronCalcBytes` this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_create(
    timezone: *const u8,
    timezone_length: usize,
    failure: *mut IronCalcBytes,
) -> *mut IronCalcWorkbook {
    // SAFETY: the caller promises `timezone` points to `timezone_length` bytes.
    let timezone = String::from_utf8_lossy(unsafe { slice_or_empty(timezone, timezone_length) });
    // SAFETY: the caller promises `failure` is null or writable.
    unsafe { into_pointer(Workbook::new(&timezone), failure) }
}

/// Opens the `length` bytes of an xlsx file at `xlsx`, and works out every formula, with `TODAY()` and `NOW()` in
/// `timezone`, as `ironcalc_workbook_create` takes it. Returns null for bytes IronCalc can't read as a workbook, and
/// writes why to `failure` unless it's null. Destroy the workbook with `ironcalc_workbook_destroy`.
///
/// # Safety
///
/// `xlsx` must point to `length` bytes, and `timezone` to `timezone_length`, unless the length is 0. `failure` must be
/// null or point to an `IronCalcBytes` this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_open(
    xlsx: *const u8,
    length: usize,
    timezone: *const u8,
    timezone_length: usize,
    failure: *mut IronCalcBytes,
) -> *mut IronCalcWorkbook {
    // SAFETY: the caller promises `xlsx` points to `length` bytes.
    let xlsx = unsafe { slice_or_empty(xlsx, length) };
    // SAFETY: the caller promises `timezone` points to `timezone_length` bytes.
    let timezone = String::from_utf8_lossy(unsafe { slice_or_empty(timezone, timezone_length) });
    // SAFETY: the caller promises `failure` is null or writable.
    unsafe { into_pointer(Workbook::open(xlsx, &timezone), failure) }
}

/// Destroys a workbook.
///
/// # Safety
///
/// `workbook` must come from `ironcalc_workbook_create` or `ironcalc_workbook_open`, and not be used again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_destroy(workbook: *mut IronCalcWorkbook) {
    // SAFETY: the caller promises the workbook came from this library and gives up its pointer.
    drop(unsafe { Box::from_raw(workbook) });
}

/// How many sheets the workbook has, hidden ones included.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_sheet_count(workbook: *const IronCalcWorkbook) -> u32 {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook.sheet_count()
}

/// Writes how far the sheet at `sheet` reaches, and its frozen panes, to `found`, and returns true, or returns false
/// and leaves `found` alone past the last sheet.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call. `found` must point to an `IronCalcSheet`
/// this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_sheet(
    workbook: *const IronCalcWorkbook,
    sheet: u32,
    found: *mut IronCalcSheet,
) -> bool {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    let Some(sheet) = workbook.sheet(sheet) else {
        return false;
    };
    let written = IronCalcSheet {
        row_count: sheet.row_count,
        column_count: sheet.column_count,
        frozen_rows: sheet.frozen_rows,
        frozen_columns: sheet.frozen_columns,
        is_hidden: sheet.is_hidden,
    };
    // SAFETY: the caller promises `found` can be written.
    unsafe { found.write(written) };
    true
}

/// The name of the sheet at `sheet`, in UTF-8, or null bytes past the last sheet.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_sheet_name(workbook: *const IronCalcWorkbook, sheet: u32) -> IronCalcBytes {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook
        .sheet(sheet)
        .map_or_else(no_bytes, |sheet| bytes(sheet.name.into_bytes()))
}

/// The width of a column, in Excel's unit: how many digits of the workbook's font fit across it. Excel's default is
/// 8.43. Returns 0 for a column or sheet that doesn't exist.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_column_width(
    workbook: *const IronCalcWorkbook,
    sheet: u32,
    column: i32,
) -> f64 {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook.column_width(sheet, column).unwrap_or(0.0)
}

/// The height of a row, in points. Returns 0 for a row or sheet that doesn't exist.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_row_height(workbook: *const IronCalcWorkbook, sheet: u32, row: i32) -> f64 {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook.row_height(sheet, row).unwrap_or(0.0)
}

/// The cells of the sheet at `sheet` from `first_row` and `first_column`, `row_count` rows of `column_count` cells,
/// row after row. Cells past the edge of the sheet, or of a sheet that doesn't exist, come back empty, and a count
/// below 0 counts as 0. Each cell's style can be read with `ironcalc_workbook_style` from then on.
///
/// # Safety
///
/// `workbook` must be a live workbook, and nothing else may use it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_cells(
    workbook: *mut IronCalcWorkbook,
    sheet: u32,
    first_row: i32,
    first_column: i32,
    row_count: i32,
    column_count: i32,
) -> IronCalcCells {
    // SAFETY: the caller promises a live workbook that only this call uses.
    let IronCalcWorkbook(workbook) = unsafe { &mut *workbook };
    let Cells {
        text,
        text_ends,
        styles,
        kinds,
        colors,
    } = workbook.cells(sheet, first_row, first_column, row_count, column_count);
    let count = kinds.len();
    let (text, text_length) = leak(text.into_bytes());
    IronCalcCells {
        count,
        text,
        text_length,
        text_ends: leak(text_ends).0,
        styles: leak(styles).0,
        kinds: leak(kinds).0,
        colors: leak(colors).0,
    }
}

/// Frees cells from `ironcalc_workbook_cells`.
///
/// # Safety
///
/// `cells` must come from `ironcalc_workbook_cells`, as it returned them, and not be used again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_cells_free(cells: IronCalcCells) {
    // SAFETY: the caller promises the cells are as `ironcalc_workbook_cells` returned them: each array was leaked with
    // `count` entries, and the text with `text_length` bytes.
    unsafe {
        free(cells.text, cells.text_length);
        free(cells.text_ends, cells.count);
        free(cells.styles, cells.count);
        free(cells.kinds, cells.count);
        free(cells.colors, cells.count);
    }
}

/// Writes the style `ironcalc_workbook_cells` gave a cell to `found`, and returns true, or returns false and leaves
/// `found` alone for a style it hasn't given.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call. `found` must point to an `IronCalcStyle`
/// this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_style(
    workbook: *const IronCalcWorkbook,
    style: i32,
    found: *mut IronCalcStyle,
) -> bool {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    let Some(style) = workbook.style(style) else {
        return false;
    };
    // SAFETY: the caller promises `found` can be written.
    unsafe { found.write(c_style(&style)) };
    true
}

/// What was typed in a cell: its formula, with its `=`, or its value as it would be typed, in UTF-8. Empty bytes for
/// an empty cell, and null bytes for a cell or sheet that doesn't exist.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_cell_input(
    workbook: *const IronCalcWorkbook,
    sheet: u32,
    row: i32,
    column: i32,
) -> IronCalcBytes {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook
        .input(sheet, row, column)
        .map_or_else(no_bytes, |input| bytes(input.into_bytes()))
}

/// Puts the `length` bytes of UTF-8 at `input` in a cell, as if they were typed there, then works out every formula
/// again, and returns true. A formula that doesn't parse still goes in, and shows as an error, as in Excel. Returns
/// false for a cell or sheet that doesn't exist, and writes why to `failure` unless it's null.
///
/// # Safety
///
/// `workbook` must be a live workbook, and nothing else may use it during the call. `input` must point to `length`
/// bytes, unless `length` is 0. `failure` must be null or point to an `IronCalcBytes` this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_set_input(
    workbook: *mut IronCalcWorkbook,
    sheet: u32,
    row: i32,
    column: i32,
    input: *const u8,
    length: usize,
    failure: *mut IronCalcBytes,
) -> bool {
    // SAFETY: the caller promises a live workbook that only this call uses.
    let IronCalcWorkbook(workbook) = unsafe { &mut *workbook };
    // SAFETY: the caller promises `input` points to `length` bytes.
    let input = String::from_utf8_lossy(unsafe { slice_or_empty(input, length) });
    let Err(message) = workbook.set_input(sheet, row, column, &input) else {
        return true;
    };
    // SAFETY: the caller promises `failure` is null or writable.
    unsafe { report(failure, message) };
    false
}

/// Takes back the last change and puts the `length` bytes of UTF-8 at `input` in a cell in its place, then works out
/// every formula once, and returns true. Undo takes both back as one change: for a value dragged through many, as a
/// slider does. With no change to take back, it's `ironcalc_workbook_set_input`. Returns false for a cell or sheet that
/// doesn't exist, leaving the workbook as it was, and writes why to `failure` unless it's null.
///
/// # Safety
///
/// `workbook` must be a live workbook, and nothing else may use it during the call. `input` must point to `length`
/// bytes, unless `length` is 0. `failure` must be null or point to an `IronCalcBytes` this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_replace_last_input(
    workbook: *mut IronCalcWorkbook,
    sheet: u32,
    row: i32,
    column: i32,
    input: *const u8,
    length: usize,
    failure: *mut IronCalcBytes,
) -> bool {
    // SAFETY: the caller promises a live workbook that only this call uses.
    let IronCalcWorkbook(workbook) = unsafe { &mut *workbook };
    // SAFETY: the caller promises `input` points to `length` bytes.
    let input = String::from_utf8_lossy(unsafe { slice_or_empty(input, length) });
    let Err(message) = workbook.replace_last_input(sheet, row, column, &input) else {
        return true;
    };
    // SAFETY: the caller promises `failure` is null or writable.
    unsafe { report(failure, message) };
    false
}

/// Takes back the last change, and works out every formula again. Returns false when there's nothing to take back.
///
/// # Safety
///
/// `workbook` must be a live workbook, and nothing else may use it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_undo(workbook: *mut IronCalcWorkbook) -> bool {
    // SAFETY: the caller promises a live workbook that only this call uses.
    let IronCalcWorkbook(workbook) = unsafe { &mut *workbook };
    workbook.can_undo() && workbook.undo()
}

/// Makes the last change taken back again, and works out every formula again. Returns false when there's nothing to
/// make again.
///
/// # Safety
///
/// `workbook` must be a live workbook, and nothing else may use it during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_redo(workbook: *mut IronCalcWorkbook) -> bool {
    // SAFETY: the caller promises a live workbook that only this call uses.
    let IronCalcWorkbook(workbook) = unsafe { &mut *workbook };
    workbook.can_redo() && workbook.redo()
}

/// Whether there's a change to take back.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_can_undo(workbook: *const IronCalcWorkbook) -> bool {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook.can_undo()
}

/// Whether there's a change taken back to make again.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_can_redo(workbook: *const IronCalcWorkbook) -> bool {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    workbook.can_redo()
}

/// The workbook as the bytes of an xlsx file. If IronCalc can't write it, the bytes are null, and why goes to
/// `failure` unless it's null.
///
/// # Safety
///
/// `workbook` must be a live workbook that nothing changes during the call. `failure` must be null or point to an
/// `IronCalcBytes` this call can write.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_workbook_xlsx(
    workbook: *const IronCalcWorkbook,
    failure: *mut IronCalcBytes,
) -> IronCalcBytes {
    // SAFETY: the caller promises a live workbook that nothing changes during the call.
    let IronCalcWorkbook(workbook) = unsafe { &*workbook };
    match workbook.xlsx() {
        Ok(xlsx) => bytes(xlsx),
        Err(message) => {
            // SAFETY: the caller promises `failure` is null or writable.
            unsafe { report(failure, message) };
            no_bytes()
        }
    }
}

/// Frees bytes from any function here. Null bytes are left alone.
///
/// # Safety
///
/// `bytes` must come from this library, as it returned them, and not be used again.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn ironcalc_bytes_free(bytes: IronCalcBytes) {
    // SAFETY: the caller promises the bytes are as this library returned them, and gives them up.
    unsafe { free(bytes.data, bytes.length) };
}

/// A new workbook handed over to C, or null with why written to `failure`.
///
/// # Safety
///
/// `failure` must be null or point to an `IronCalcBytes` this call can write.
unsafe fn into_pointer(workbook: Result<Workbook, String>, failure: *mut IronCalcBytes) -> *mut IronCalcWorkbook {
    match workbook {
        Ok(workbook) => Box::into_raw(Box::new(IronCalcWorkbook(workbook))),
        Err(message) => {
            // SAFETY: the caller promises `failure` is null or writable.
            unsafe { report(failure, message) };
            ptr::null_mut()
        }
    }
}

/// Writes `message` to `failure` as bytes the caller frees, unless `failure` is null.
///
/// # Safety
///
/// `failure` must be null or point to an `IronCalcBytes` this call can write.
unsafe fn report(failure: *mut IronCalcBytes, message: String) {
    if failure.is_null() {
        return;
    }
    // SAFETY: the caller promises `failure` is writable, and it isn't null.
    unsafe { failure.write(bytes(message.into_bytes())) };
}

fn c_style(style: &CellStyle) -> IronCalcStyle {
    IronCalcStyle {
        text_color: style.text_color,
        fill_color: style.fill_color,
        font_size: style.font_size,
        is_bold: style.is_bold,
        is_italic: style.is_italic,
        is_underlined: style.is_underlined,
        is_struck_through: style.is_struck_through,
        wraps_text: style.wraps_text,
        horizontal: style.horizontal as u8,
        vertical: style.vertical as u8,
        top: c_line(style.top),
        right: c_line(style.right),
        bottom: c_line(style.bottom),
        left: c_line(style.left),
    }
}

fn c_line(line: Line) -> IronCalcLine {
    IronCalcLine {
        color: line.color,
        width: line.width,
    }
}

fn bytes(data: Vec<u8>) -> IronCalcBytes {
    let (data, length) = leak(data);
    IronCalcBytes { data, length }
}

fn no_bytes() -> IronCalcBytes {
    IronCalcBytes {
        data: ptr::null_mut(),
        length: 0,
    }
}

/// Hands `values` over to C, as a pointer and a length that `free` takes back.
fn leak<T>(values: Vec<T>) -> (*mut T, usize) {
    let length = values.len();
    (Box::into_raw(values.into_boxed_slice()).cast::<T>(), length)
}

/// Takes back values `leak` handed over, and frees them.
///
/// # Safety
///
/// `data` and `length` must be as `leak` returned them, or `data` null.
unsafe fn free<T>(data: *mut T, length: usize) {
    if data.is_null() {
        return;
    }
    // SAFETY: the caller promises `leak` boxed these `length` values at `data`.
    drop(unsafe { Box::from_raw(ptr::slice_from_raw_parts_mut(data, length)) });
}

/// `length` bytes at `data`, or none when `length` is 0, in which case `data` may be null.
///
/// # Safety
///
/// `data` must point to `length` bytes, unless `length` is 0.
unsafe fn slice_or_empty<'a>(data: *const u8, length: usize) -> &'a [u8] {
    if length == 0 {
        return &[];
    }
    // SAFETY: the caller promises `length` bytes at `data`, which isn't null since `length` isn't 0.
    unsafe { slice::from_raw_parts(data, length) }
}
