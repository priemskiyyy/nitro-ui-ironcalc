//! The C ABI's contract, tested only through the functions Swift and the JNI bridge call.
//!
//! The samples come from `scripts/make-samples.py`, written by openpyxl, which keeps no values for formulas: every
//! number a formula shows here, IronCalc worked out. The expected values were worked out apart, in Python.

use std::ptr;
use std::slice;

use ironcalc_core::{
    IronCalcBytes, IronCalcCells, IronCalcLine, IronCalcSheet, IronCalcStyle, IronCalcWorkbook, ironcalc_bytes_free,
    ironcalc_cells_free, ironcalc_workbook_can_redo, ironcalc_workbook_can_undo, ironcalc_workbook_cell_input,
    ironcalc_workbook_cells, ironcalc_workbook_column_width, ironcalc_workbook_create, ironcalc_workbook_destroy,
    ironcalc_workbook_open, ironcalc_workbook_redo, ironcalc_workbook_replace_last_input, ironcalc_workbook_row_height,
    ironcalc_workbook_set_input, ironcalc_workbook_sheet, ironcalc_workbook_sheet_count, ironcalc_workbook_sheet_name,
    ironcalc_workbook_style, ironcalc_workbook_undo, ironcalc_workbook_xlsx,
};

/// `ironcalc_workbook_set_input` or `ironcalc_workbook_replace_last_input`.
type PutInput =
    unsafe extern "C" fn(*mut IronCalcWorkbook, u32, i32, i32, *const u8, usize, *mut IronCalcBytes) -> bool;

const BUDGET: &[u8] = include_bytes!("../samples/budget.xlsx");
const LOAN: &[u8] = include_bytes!("../samples/loan.xlsx");
const SALES: &[u8] = include_bytes!("../samples/sales.xlsx");

const TIMEZONE: &str = "Europe/Berlin";

const NUMBER: u8 = 1;
const TEXT: u8 = 2;
const BOOLEAN: u8 = 3;
const ERROR: u8 = 4;
const EMPTY: u8 = 0;

const CENTER: u8 = 2;
const RED: u32 = 0xFFFF_0000;
const WHITE: u32 = 0xFFFF_FFFF;
/// The samples' header fill.
const PINE: u32 = 0xFF2F_5D50;

/// A workbook that destroys itself, so a failing assertion doesn't leak it.
struct Workbook(*mut IronCalcWorkbook);

/// One cell, as `ironcalc_workbook_cells` gave it.
#[derive(Debug, PartialEq)]
struct Cell {
    text: String,
    style: i32,
    kind: u8,
    color: u32,
}

impl Workbook {
    fn open(xlsx: &[u8]) -> Self {
        Self::try_open(xlsx).expect("the workbook opens")
    }

    fn try_open(xlsx: &[u8]) -> Result<Self, String> {
        let mut failure = no_bytes();
        // SAFETY: the pointers and lengths describe `xlsx` and the timezone, and `failure` can be written.
        let workbook = unsafe {
            ironcalc_workbook_open(
                xlsx.as_ptr(),
                xlsx.len(),
                TIMEZONE.as_ptr(),
                TIMEZONE.len(),
                &raw mut failure,
            )
        };
        if workbook.is_null() {
            return Err(take_string(failure).unwrap_or_default());
        }
        Ok(Self(workbook))
    }

    fn sheet_count(&self) -> u32 {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        unsafe { ironcalc_workbook_sheet_count(self.0) }
    }

    fn sheet(&self, sheet: u32) -> Option<IronCalcSheet> {
        let mut found = IronCalcSheet {
            row_count: 0,
            column_count: 0,
            frozen_rows: 0,
            frozen_columns: 0,
            is_hidden: false,
        };
        // SAFETY: the workbook is live, nothing changes it during the call, and `found` can be written.
        unsafe { ironcalc_workbook_sheet(self.0, sheet, &raw mut found) }.then_some(found)
    }

    fn sheet_name(&self, sheet: u32) -> Option<String> {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        take_string(unsafe { ironcalc_workbook_sheet_name(self.0, sheet) })
    }

    fn cells(&mut self, sheet: u32, first_row: i32, first_column: i32, rows: i32, columns: i32) -> Vec<Cell> {
        // SAFETY: the workbook is live, and only this call uses it.
        let cells = unsafe { ironcalc_workbook_cells(self.0, sheet, first_row, first_column, rows, columns) };
        let read = read_cells(&cells);
        // SAFETY: the cells are as `ironcalc_workbook_cells` returned them, and aren't used again.
        unsafe { ironcalc_cells_free(cells) };
        read
    }

    fn cell(&mut self, sheet: u32, row: i32, column: i32) -> Cell {
        self.cells(sheet, row, column, 1, 1).remove(0)
    }

    fn text(&mut self, sheet: u32, row: i32, column: i32) -> String {
        self.cell(sheet, row, column).text
    }

    fn style(&self, style: i32) -> Option<IronCalcStyle> {
        let line = || IronCalcLine { color: 0, width: 0 };
        let mut found = IronCalcStyle {
            text_color: 0,
            fill_color: 0,
            font_size: 0.0,
            is_bold: false,
            is_italic: false,
            is_underlined: false,
            is_struck_through: false,
            wraps_text: false,
            horizontal: 0,
            vertical: 0,
            top: line(),
            right: line(),
            bottom: line(),
            left: line(),
        };
        // SAFETY: the workbook is live, nothing changes it during the call, and `found` can be written.
        unsafe { ironcalc_workbook_style(self.0, style, &raw mut found) }.then_some(found)
    }

    fn input(&self, sheet: u32, row: i32, column: i32) -> Option<String> {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        take_string(unsafe { ironcalc_workbook_cell_input(self.0, sheet, row, column) })
    }

    fn set_input(&mut self, sheet: u32, row: i32, column: i32, input: &str) -> Result<(), String> {
        self.put_input(ironcalc_workbook_set_input, sheet, row, column, input)
    }

    fn replace_last_input(&mut self, sheet: u32, row: i32, column: i32, input: &str) -> Result<(), String> {
        self.put_input(ironcalc_workbook_replace_last_input, sheet, row, column, input)
    }

    fn put_input(&mut self, put: PutInput, sheet: u32, row: i32, column: i32, input: &str) -> Result<(), String> {
        let mut failure = no_bytes();
        // SAFETY: the workbook is live and only this call uses it, the pointer and length describe `input`, and
        // `failure` can be written.
        let did_set = unsafe {
            put(
                self.0,
                sheet,
                row,
                column,
                input.as_ptr(),
                input.len(),
                &raw mut failure,
            )
        };
        if did_set {
            return Ok(());
        }
        Err(take_string(failure).unwrap_or_default())
    }

    fn undo(&mut self) -> bool {
        // SAFETY: the workbook is live, and only this call uses it.
        unsafe { ironcalc_workbook_undo(self.0) }
    }

    fn redo(&mut self) -> bool {
        // SAFETY: the workbook is live, and only this call uses it.
        unsafe { ironcalc_workbook_redo(self.0) }
    }

    fn can_undo(&self) -> bool {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        unsafe { ironcalc_workbook_can_undo(self.0) }
    }

    fn can_redo(&self) -> bool {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        unsafe { ironcalc_workbook_can_redo(self.0) }
    }

    fn column_width(&self, sheet: u32, column: i32) -> f64 {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        unsafe { ironcalc_workbook_column_width(self.0, sheet, column) }
    }

    fn row_height(&self, sheet: u32, row: i32) -> f64 {
        // SAFETY: the workbook is live, and nothing changes it during the call.
        unsafe { ironcalc_workbook_row_height(self.0, sheet, row) }
    }

    fn xlsx(&self) -> Vec<u8> {
        let mut failure = no_bytes();
        // SAFETY: the workbook is live, nothing changes it during the call, and `failure` can be written.
        let bytes = unsafe { ironcalc_workbook_xlsx(self.0, &raw mut failure) };
        assert!(failure.data.is_null(), "{:?}", take_string(failure));
        take_bytes(bytes).expect("the workbook saves")
    }

    /// Every cell of every sheet as it shows, and as it was typed.
    fn everything(&mut self) -> Vec<(String, String)> {
        let mut everything = Vec::new();
        for sheet in 0..self.sheet_count() {
            let found = self.sheet(sheet).expect("the sheet exists");
            for row in 1..=found.row_count {
                for column in 1..=found.column_count {
                    let text = self.text(sheet, row, column);
                    let input = self.input(sheet, row, column).expect("the cell exists");
                    everything.push((text, input));
                }
            }
        }
        everything
    }
}

impl Drop for Workbook {
    fn drop(&mut self) {
        // SAFETY: the workbook came from this library, and isn't used again.
        unsafe { ironcalc_workbook_destroy(self.0) };
    }
}

fn no_bytes() -> IronCalcBytes {
    IronCalcBytes {
        data: ptr::null_mut(),
        length: 0,
    }
}

fn take_bytes(bytes: IronCalcBytes) -> Option<Vec<u8>> {
    if bytes.data.is_null() {
        return None;
    }
    // SAFETY: bytes this library returned point to `length` bytes.
    let copied = unsafe { slice::from_raw_parts(bytes.data, bytes.length) }.to_vec();
    // SAFETY: the bytes are as this library returned them, and aren't used again.
    unsafe { ironcalc_bytes_free(bytes) };
    Some(copied)
}

fn take_string(bytes: IronCalcBytes) -> Option<String> {
    take_bytes(bytes).map(|bytes| String::from_utf8(bytes).expect("the library returns UTF-8"))
}

fn read_cells(cells: &IronCalcCells) -> Vec<Cell> {
    // SAFETY: cells this library returned have `count` entries in each array, and `text_length` bytes of text.
    let (text, ends, styles, kinds, colors) = unsafe {
        (
            slice::from_raw_parts(cells.text, cells.text_length),
            slice::from_raw_parts(cells.text_ends, cells.count),
            slice::from_raw_parts(cells.styles, cells.count),
            slice::from_raw_parts(cells.kinds, cells.count),
            slice::from_raw_parts(cells.colors, cells.count),
        )
    };
    let mut start = 0;
    (0..cells.count)
        .map(|index| {
            let end = ends[index] as usize;
            let cell = Cell {
                text: String::from_utf8(text[start..end].to_vec()).expect("each cell's text is UTF-8"),
                style: styles[index],
                kind: kinds[index],
                color: colors[index],
            };
            start = end;
            cell
        })
        .collect()
}

#[test]
fn an_xlsx_file_opens_with_its_sheets_in_order() {
    let workbook = Workbook::open(SALES);

    assert_eq!(workbook.sheet_count(), 3);
    let names: Vec<_> = (0..3).filter_map(|sheet| workbook.sheet_name(sheet)).collect();
    assert_eq!(names, ["Summary", "Sales", "Prices"]);
    assert_eq!(workbook.sheet_name(3), None);
}

#[test]
fn a_sheet_says_how_far_its_cells_reach_and_which_panes_are_frozen() {
    let workbook = Workbook::open(SALES);

    let sales = workbook.sheet(1).expect("the sales sheet exists");

    assert_eq!((sales.row_count, sales.column_count), (10_001, 7));
    assert_eq!((sales.frozen_rows, sales.frozen_columns), (1, 0));
    assert!(!sales.is_hidden);
    assert!(workbook.sheet(3).is_none());
}

#[test]
fn every_formula_is_worked_out_when_the_file_opens() {
    let mut workbook = Workbook::open(BUDGET);

    assert_eq!(workbook.text(0, 19, 2), "904.31 €");
    assert_eq!(workbook.text(0, 20, 2), "28.3%");
    assert_eq!(workbook.text(0, 21, 2), "Yes");
    assert_eq!(workbook.text(0, 22, 2), "10,851.76 €");
    assert_eq!(workbook.text(0, 23, 2), "Rent");
    assert_eq!(workbook.text(0, 24, 2), "2 categories");
}

#[test]
fn cells_come_back_row_after_row_as_their_number_formats_show_them() {
    let mut workbook = Workbook::open(BUDGET);

    let cells = workbook.cells(0, 3, 1, 2, 2);

    let texts: Vec<_> = cells.iter().map(|cell| cell.text.as_str()).collect();
    assert_eq!(texts, ["Monthly income", "3,200.00 €", "Savings goal", "15.0%"]);
}

#[test]
fn each_cell_says_what_it_holds() {
    let mut workbook = Workbook::open(BUDGET);
    workbook.set_input(0, 30, 1, "TRUE").expect("the cell exists");
    workbook.set_input(0, 30, 2, "=1/0").expect("the cell exists");

    assert_eq!(workbook.cell(0, 3, 2).kind, NUMBER);
    assert_eq!(workbook.cell(0, 3, 1).kind, TEXT);
    assert_eq!(workbook.cell(0, 30, 1).kind, BOOLEAN);
    assert_eq!(workbook.cell(0, 30, 2).kind, ERROR);
    assert_eq!(workbook.cell(0, 30, 3).kind, EMPTY);
    assert_eq!(workbook.cell(0, 23, 2).kind, TEXT, "a formula's kind is its value's");
}

#[test]
fn an_edit_changes_every_formula_that_depends_on_it() {
    let mut workbook = Workbook::open(BUDGET);

    workbook.set_input(0, 3, 2, "4000").expect("the cell exists");

    assert_eq!(workbook.text(0, 3, 2), "4,000.00 €", "the cell keeps its number format");
    assert_eq!(workbook.text(0, 19, 2), "1,704.31 €");
    assert_eq!(workbook.text(0, 20, 2), "42.6%");
}

#[test]
fn an_edit_on_one_sheet_changes_the_totals_on_another() {
    let mut workbook = Workbook::open(SALES);
    let before = workbook.text(0, 12, 2);

    workbook.set_input(2, 2, 2, "100").expect("the price exists");

    assert_ne!(workbook.text(0, 12, 2), before);
    assert_eq!(workbook.text(2, 2, 2), "100.00 €");
}

#[test]
fn a_typed_formula_is_worked_out() {
    let mut workbook = Workbook::open(LOAN);

    workbook
        .set_input(0, 3, 7, "=-PMT(B4/12,B5*12,B3)")
        .expect("the cell exists");
    workbook
        .set_input(0, 4, 7, "=SUMIF(E9:E308,\">500\")")
        .expect("the cell exists");

    // As in Excel, a payment typed into a cell with no format of its own takes the locale's currency format.
    assert_eq!(workbook.text(0, 3, 7), "$1,305.83");
    assert_eq!(workbook.text(0, 3, 5), "1,305.83 €", "the sample's own payment agrees");
    assert_eq!(workbook.cell(0, 4, 7).kind, NUMBER);
}

#[test]
fn errors_show_as_excel_shows_them() {
    let mut workbook = Workbook::open(BUDGET);

    workbook.set_input(0, 30, 1, "=1/0").expect("the cell exists");
    workbook
        .set_input(0, 30, 2, "=NOSUCHFUNCTION(1)")
        .expect("the cell exists");
    workbook.set_input(0, 30, 3, "=Nowhere!A1").expect("the cell exists");
    workbook
        .set_input(0, 30, 4, "=1+")
        .expect("a formula that doesn't parse still goes in");

    assert_eq!(workbook.text(0, 30, 1), "#DIV/0!");
    assert_eq!(workbook.text(0, 30, 2), "#NAME?");
    assert_eq!(workbook.text(0, 30, 3), "#REF!");
    assert_eq!(workbook.cell(0, 30, 4).kind, ERROR);
    assert_eq!(workbook.input(0, 30, 4).as_deref(), Some("=1+"));
}

#[test]
fn a_cells_input_is_its_formula_or_its_value_as_typed() {
    let workbook = Workbook::open(BUDGET);

    assert_eq!(workbook.input(0, 7, 6).as_deref(), Some("=AVERAGE(C7:E7)"));
    assert_eq!(workbook.input(0, 3, 2).as_deref(), Some("3200"));
    assert_eq!(workbook.input(0, 40, 1).as_deref(), Some(""));
    assert_eq!(workbook.input(9, 1, 1), None);
}

#[test]
fn undo_takes_back_an_edit_and_redo_makes_it_again() {
    let mut workbook = Workbook::open(BUDGET);
    assert!(!workbook.can_undo());

    workbook.set_input(0, 3, 2, "4000").expect("the cell exists");
    assert!(workbook.can_undo());
    assert!(workbook.undo());

    assert_eq!(workbook.text(0, 19, 2), "904.31 €");
    assert!(workbook.can_redo());
    assert!(workbook.redo());
    assert_eq!(workbook.text(0, 19, 2), "1,704.31 €");
    assert!(!workbook.redo(), "there's nothing more to make again");
}

#[test]
fn a_value_dragged_through_many_is_taken_back_by_one_undo() {
    let mut workbook = Workbook::open(BUDGET);
    workbook.set_input(0, 3, 2, "3300").expect("the cell exists");
    workbook.replace_last_input(0, 3, 2, "3700").expect("the cell exists");
    workbook.replace_last_input(0, 3, 2, "4000").expect("the cell exists");

    assert_eq!(workbook.text(0, 19, 2), "1,704.31 €");
    assert!(workbook.undo());
    assert_eq!(workbook.text(0, 19, 2), "904.31 €");
    assert!(!workbook.can_undo(), "the drag was one change");
    assert!(workbook.redo());
    assert_eq!(workbook.text(0, 19, 2), "1,704.31 €");
}

#[test]
fn a_replacing_input_where_there_is_no_cell_leaves_the_workbook_as_it_was() {
    let mut workbook = Workbook::open(BUDGET);
    workbook.set_input(0, 3, 2, "4000").expect("the cell exists");

    let failed = workbook.replace_last_input(9, 3, 2, "5000");

    assert!(failed.is_err_and(|why| !why.is_empty()));
    assert_eq!(workbook.text(0, 19, 2), "1,704.31 €");
    assert!(workbook.undo());
    assert!(!workbook.can_undo());
}

#[test]
fn a_replacing_input_with_nothing_to_take_back_is_a_change_of_its_own() {
    let mut workbook = Workbook::open(BUDGET);

    workbook.replace_last_input(0, 3, 2, "4000").expect("the cell exists");

    assert_eq!(workbook.text(0, 19, 2), "1,704.31 €");
    assert!(workbook.undo());
    assert_eq!(workbook.text(0, 19, 2), "904.31 €");
}

#[test]
fn a_workbook_saved_and_opened_again_has_the_same_values_and_formulas() {
    let mut workbook = Workbook::open(SALES);
    workbook.set_input(2, 3, 2, "12.5").expect("the price exists");
    workbook
        .set_input(1, 10_002, 4, "=PMT(1%,12,1000)")
        .expect("the cell exists");

    let mut reopened = Workbook::open(&workbook.xlsx());

    assert_eq!(reopened.text(2, 3, 2), "12.50 €");
    assert_eq!(reopened.input(1, 10_002, 4).as_deref(), Some("=PMT(1%,12,1000)"));
    assert_eq!(reopened.everything(), workbook.everything());
}

#[test]
fn a_saved_workbook_keeps_its_formats_widths_and_frozen_panes() {
    let original = Workbook::open(BUDGET);

    let mut reopened = Workbook::open(&original.xlsx());

    assert_eq!(reopened.text(0, 3, 2), "3,200.00 €");
    assert!((reopened.column_width(0, 1) - 24.0).abs() < 0.01);
    let sheet = reopened.sheet(0).expect("the sheet exists");
    assert_eq!((sheet.frozen_rows, sheet.frozen_columns), (6, 1));
    let header = reopened.cell(0, 6, 1);
    let style = reopened.style(header.style).expect("the header's style was read");
    assert!(style.is_bold);
    assert_eq!(style.fill_color, PINE);
}

#[test]
fn styles_bring_their_fonts_fills_borders_and_alignment() {
    let mut workbook = Workbook::open(BUDGET);

    let header = workbook.cell(0, 6, 1);
    let total = workbook.cell(0, 17, 2);
    let title = workbook.cell(0, 1, 1);

    let style = workbook.style(header.style).expect("the header's style was read");
    assert!(style.is_bold);
    assert_eq!(style.text_color, WHITE);
    assert_eq!(style.fill_color, PINE);
    assert_eq!(style.horizontal, CENTER);
    let style = workbook.style(total.style).expect("the total's style was read");
    assert_eq!(style.top.width, 1);
    assert_eq!(style.bottom.width, 0);
    let style = workbook.style(title.style).expect("the title's style was read");
    assert!((style.font_size - 14.0).abs() < f64::EPSILON);
    assert_eq!(style.fill_color, 0, "no fill is none, not white");
}

#[test]
fn a_style_no_cell_was_read_with_is_unknown() {
    let mut workbook = Workbook::open(BUDGET);
    let read = workbook.cells(0, 1, 1, 20, 8);
    let unread = read.iter().map(|cell| cell.style).max().unwrap_or(0) + 1;

    assert!(workbook.style(read[0].style).is_some());
    assert!(workbook.style(unread).is_none());
}

#[test]
fn a_number_format_gives_its_colour_to_the_numbers_it_colours() {
    let mut workbook = Workbook::open(BUDGET);

    let under = workbook.cell(0, 9, 7);
    let over = workbook.cell(0, 8, 7);

    assert_eq!(under.text, "-0.20 €");
    assert_eq!(under.color, RED);
    assert_eq!(over.text, "5.42 €");
    assert_eq!(over.color, 0);
}

#[test]
fn widths_come_in_excels_unit_and_heights_in_points() {
    let workbook = Workbook::open(BUDGET);

    assert!((workbook.column_width(0, 1) - 24.0).abs() < 0.01);
    assert!(
        (workbook.column_width(0, 20) - 10.0).abs() < 0.01,
        "IronCalc's default width"
    );
    assert!(workbook.row_height(0, 1) > 0.0);
    assert!(workbook.column_width(9, 1).abs() < f64::EPSILON, "no such sheet");
}

#[test]
fn cells_past_the_sheets_edge_or_in_no_sheet_come_back_empty() {
    let mut workbook = Workbook::open(BUDGET);

    let past = workbook.cells(0, 1_048_576, 16_384, 1, 3);
    let nowhere = workbook.cells(9, 1, 1, 2, 2);
    let none = workbook.cells(0, 1, 1, -4, 2);

    assert_eq!(past.len(), 3);
    assert!(past.iter().all(|cell| cell.kind == EMPTY && cell.text.is_empty()));
    assert_eq!(nowhere.len(), 4);
    assert!(nowhere.iter().all(|cell| cell.kind == EMPTY));
    assert_eq!(none, []);
}

#[test]
fn an_input_where_there_is_no_cell_fails_with_why() {
    let mut workbook = Workbook::open(BUDGET);

    let no_sheet = workbook.set_input(9, 1, 1, "1");
    let no_row = workbook.set_input(0, 0, 1, "1");

    assert!(no_sheet.is_err_and(|message| !message.is_empty()));
    assert!(no_row.is_err_and(|message| !message.is_empty()));
}

#[test]
fn emoji_and_accents_cross_to_ironcalc_and_back_intact() {
    let mut workbook = Workbook::open(BUDGET);

    workbook.set_input(0, 30, 1, "Café ☕️ 😀").expect("the cell exists");
    workbook.set_input(0, 30, 2, "=A30&\" ✓\"").expect("the cell exists");

    assert_eq!(workbook.text(0, 30, 1), "Café ☕️ 😀");
    assert_eq!(workbook.text(0, 30, 2), "Café ☕️ 😀 ✓");
}

#[test]
fn bytes_that_are_not_a_workbook_fail_to_open_with_why() {
    let failure = Workbook::try_open(b"not a zip file").err();

    assert!(failure.is_some_and(|message| !message.is_empty()));
}

#[test]
fn an_empty_workbook_has_one_empty_sheet() {
    let mut failure = no_bytes();
    // SAFETY: the pointer and length describe the timezone, and `failure` can be written.
    let created = unsafe { ironcalc_workbook_create(TIMEZONE.as_ptr(), TIMEZONE.len(), &raw mut failure) };
    assert!(!created.is_null(), "{:?}", take_string(failure));
    let mut workbook = Workbook(created);

    assert_eq!(workbook.sheet_count(), 1);
    assert_eq!(workbook.cell(0, 1, 1).kind, EMPTY);
    workbook.set_input(0, 1, 1, "=6*7").expect("the cell exists");
    assert_eq!(workbook.text(0, 1, 1), "42");
}

#[test]
fn a_timezone_ironcalc_does_not_know_fails_to_create_a_workbook() {
    let timezone = "Atlantis/Lost";
    let mut failure = no_bytes();

    // SAFETY: the pointer and length describe the timezone, and `failure` can be written.
    let created = unsafe { ironcalc_workbook_create(timezone.as_ptr(), timezone.len(), &raw mut failure) };

    assert!(created.is_null());
    assert!(take_string(failure).is_some_and(|message| !message.is_empty()));
}
