//! A workbook as the phone shows it: IronCalc's model, read a block of cells at a time, edited a cell at a time.

use std::collections::HashMap;
use std::io::Cursor;
use std::panic::{self, AssertUnwindSafe};

use ironcalc::base::formatter::format::format_number;
use ironcalc::base::language::{Language, get_language};
use ironcalc::base::locale::{Locale, get_locale};
use ironcalc::base::types::{
    BorderItem, BorderStyle, Cell, CellType, Color, HorizontalAlignment, SheetState, Style, VerticalAlignment,
};
use ironcalc::base::{COLUMN_WIDTH_FACTOR, Model, ROW_HEIGHT_FACTOR, UserModel};
use ironcalc::export::save_xlsx_to_writer;
use ironcalc::import::load_from_xlsx_bytes;

/// Formulas are read and written in English, with English names for functions and errors, as Excel stores them.
const LANGUAGE: &str = "en";
/// Numbers show with a point before the decimals and commas between thousands.
const LOCALE: &str = "en";
/// IronCalc names an empty workbook; the name isn't written to the xlsx file.
const NEW_WORKBOOK_NAME: &str = "Workbook";

/// The colours a number format names in brackets, such as `[Red]`, in the order IronCalc's lexer numbers them.
const FORMAT_COLORS: [u32; 7] = [
    0xFF00_0000,
    0xFFFF_FFFF,
    0xFFFF_0000,
    0xFF00_8000,
    0xFF00_00FF,
    0xFFFF_FF00,
    0xFFFF_00FF,
];

/// What a cell holds, which decides where Excel puts it when its style says nothing: numbers to the right, text to the
/// left, and truth values and errors in the middle.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum CellKind {
    Empty = 0,
    Number = 1,
    Text = 2,
    Boolean = 3,
    Error = 4,
}

/// Where a cell's text sits across it. `General` leaves it to the cell's kind, as Excel does.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Horizontal {
    General = 0,
    Left = 1,
    Center = 2,
    Right = 3,
}

/// Where a cell's text sits up and down it.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
#[repr(u8)]
pub enum Vertical {
    Bottom = 0,
    Center = 1,
    Top = 2,
}

/// One side of a cell's border: its colour, as `0xAARRGGBB`, and how many points thick it is. A width of 0 is no line.
#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub struct Line {
    pub color: u32,
    pub width: u8,
}

/// How a cell looks, with every colour resolved from the workbook's theme. A colour of 0, transparent, is none: the
/// app's own text colour, or no fill.
#[derive(Clone, Copy, PartialEq, Debug)]
// Excel's fonts have each of these on or off, and they mean nothing together.
#[allow(clippy::struct_excessive_bools)]
pub struct CellStyle {
    pub text_color: u32,
    pub fill_color: u32,
    pub font_size: f64,
    pub is_bold: bool,
    pub is_italic: bool,
    pub is_underlined: bool,
    pub is_struck_through: bool,
    pub wraps_text: bool,
    pub horizontal: Horizontal,
    pub vertical: Vertical,
    pub top: Line,
    pub right: Line,
    pub bottom: Line,
    pub left: Line,
}

/// A sheet's name, how far its cells reach, and its frozen panes.
#[derive(Clone, PartialEq, Eq, Debug)]
pub struct Sheet {
    pub name: String,
    /// The last row and column that hold anything, from 1: a sheet with nothing in it reaches 1 by 1.
    pub row_count: i32,
    pub column_count: i32,
    pub frozen_rows: i32,
    pub frozen_columns: i32,
    pub is_hidden: bool,
}

/// A block of cells, row after row, as columns of values: one string of all their texts, and for each cell where its
/// text ends in it, its style, its kind, and the colour its number format gives it, or 0 for none.
#[derive(Default, Debug)]
pub struct Cells {
    pub text: String,
    pub text_ends: Vec<u32>,
    pub styles: Vec<i32>,
    pub kinds: Vec<u8>,
    pub colors: Vec<u32>,
}

/// An IronCalc workbook, and the styles its cells have been read with, by IronCalc's own index for each style, each
/// with its number format.
pub struct Workbook {
    model: UserModel<'static>,
    styles: HashMap<i32, (CellStyle, String)>,
    locale: &'static Locale,
    language: &'static Language,
}

impl Workbook {
    /// An empty workbook with one sheet, whose `TODAY()` and `NOW()` are in `timezone`, an IANA name such as
    /// "Europe/Berlin".
    pub fn new(timezone: &str) -> Result<Workbook, String> {
        // IronCalc wants every argument of an empty model to live as long as the model, which a timezone from the
        // phone doesn't, so the model starts in UTC and moves.
        let mut model = Model::new_empty(NEW_WORKBOOK_NAME, LOCALE, "UTC", LANGUAGE)?;
        model.set_timezone(timezone)?;
        Workbook::from_model(model)
    }

    /// The workbook in `xlsx`, the bytes of an Excel file, with every formula evaluated.
    pub fn open(xlsx: &[u8], timezone: &str) -> Result<Workbook, String> {
        let model = unpanicked(|| {
            let workbook =
                load_from_xlsx_bytes(xlsx, NEW_WORKBOOK_NAME, LOCALE, timezone).map_err(|error| error.to_string())?;
            let mut model = Model::from_workbook(workbook, LANGUAGE)?;
            // Files keep the values their formulas had when they were saved, and some writers keep none. Evaluating
            // once makes every value IronCalc's own, so the first edit doesn't change cells nobody touched.
            model.evaluate();
            Ok(model)
        })?;
        Workbook::from_model(model)
    }

    fn from_model(model: Model<'static>) -> Result<Workbook, String> {
        Ok(Workbook {
            model: UserModel::from_model(model),
            styles: HashMap::new(),
            locale: get_locale(LOCALE)?,
            language: get_language(LANGUAGE)?,
        })
    }

    pub fn sheet_count(&self) -> u32 {
        // A workbook has as many sheets as fit in its sheet indexes, which are u32 throughout IronCalc.
        u32::try_from(self.model.get_model().workbook.worksheets.len()).unwrap_or(u32::MAX)
    }

    pub fn sheet(&self, sheet: u32) -> Option<Sheet> {
        let worksheet = self.model.get_model().workbook.worksheet(sheet).ok()?;
        let dimension = worksheet.dimension();
        Some(Sheet {
            name: worksheet.name.clone(),
            row_count: dimension.max_row,
            column_count: dimension.max_column,
            frozen_rows: worksheet.frozen_rows,
            frozen_columns: worksheet.frozen_columns,
            is_hidden: !matches!(worksheet.state, SheetState::Visible),
        })
    }

    /// The column's width in Excel's unit, the width of a digit in the workbook's font, or `None` for no such column.
    pub fn column_width(&self, sheet: u32, column: i32) -> Option<f64> {
        let pixels = self.model.get_column_width(sheet, column).ok()?;
        Some(pixels / COLUMN_WIDTH_FACTOR)
    }

    /// The row's height in points, or `None` for no such row.
    pub fn row_height(&self, sheet: u32, row: i32) -> Option<f64> {
        let pixels = self.model.get_row_height(sheet, row).ok()?;
        Some(pixels / ROW_HEIGHT_FACTOR)
    }

    /// The cells from `first_row` and `first_column`, `row_count` rows of `column_count` cells. Cells past the edge of
    /// the sheet, or of a sheet that doesn't exist, come back empty.
    pub fn cells(&mut self, sheet: u32, first_row: i32, first_column: i32, row_count: i32, column_count: i32) -> Cells {
        let mut cells = Cells::default();
        for row in first_row..first_row.saturating_add(row_count.max(0)) {
            for column in first_column..first_column.saturating_add(column_count.max(0)) {
                self.read_cell(sheet, row, column, &mut cells);
            }
        }
        cells
    }

    fn read_cell(&mut self, sheet: u32, row: i32, column: i32, cells: &mut Cells) {
        let model = self.model.get_model();
        let style_index = model.get_cell_style_index(sheet, row, column).unwrap_or(0);
        if !self.styles.contains_key(&style_index) {
            let style = model.get_style_for_cell(sheet, row, column).unwrap_or_default();
            let resolved = self.resolve(&style);
            self.styles.insert(style_index, (resolved, style.num_fmt));
        }
        let (_, number_format) = &self.styles[&style_index];
        let cell = model
            .workbook
            .worksheet(sheet)
            .ok()
            .and_then(|worksheet| worksheet.cell(row, column));
        // IronCalc formats a number through a closure it may call more than once, so the colour comes out through a
        // shared cell rather than a captured variable.
        let color = std::cell::Cell::new(0);
        let text = cell.as_deref().map_or_else(String::new, |cell| {
            cell.formatted_value(&model.workbook.shared_strings, self.language, |value| {
                let formatted = format_number(value, number_format, self.locale);
                color.set(format_color(formatted.color));
                formatted.text
            })
        });
        cells.text.push_str(&text);
        // A block's text is far shorter than 4 GB: it's what fits on a screen or two.
        cells
            .text_ends
            .push(u32::try_from(cells.text.len()).unwrap_or(u32::MAX));
        cells.styles.push(style_index);
        cells.kinds.push(cell.as_deref().map_or(CellKind::Empty, kind) as u8);
        cells.colors.push(color.get());
    }

    fn resolve(&self, style: &Style) -> CellStyle {
        let alignment = style.alignment.clone().unwrap_or_default();
        CellStyle {
            text_color: self.color(&style.font.color, 0),
            fill_color: self.color(&style.fill.color, 0),
            font_size: f64::from(style.font.sz),
            is_bold: style.font.b,
            is_italic: style.font.i,
            is_underlined: style.font.u,
            is_struck_through: style.font.strike,
            wraps_text: alignment.wrap_text,
            horizontal: horizontal(&alignment.horizontal),
            vertical: vertical(&alignment.vertical),
            top: self.line(style.border.top.as_ref()),
            right: self.line(style.border.right.as_ref()),
            bottom: self.line(style.border.bottom.as_ref()),
            left: self.line(style.border.left.as_ref()),
        }
    }

    fn line(&self, item: Option<&BorderItem>) -> Line {
        let Some(item) = item else {
            return Line::default();
        };
        Line {
            color: self.color(&item.color, 0xFF00_0000),
            width: width(&item.style),
        }
    }

    /// `color` as `0xAARRGGBB`, with the theme's colours and tints resolved, or `otherwise` when it's none.
    fn color(&self, color: &Color, otherwise: u32) -> u32 {
        let hex = self.model.resolve_color(color);
        let Some(digits) = hex.strip_prefix('#') else {
            return otherwise;
        };
        u32::from_str_radix(digits, 16).map_or(otherwise, |rgb| 0xFF00_0000 | rgb)
    }

    /// The style read with some cell, by the index `cells` gave, or `None` for an index it hasn't given.
    pub fn style(&self, index: i32) -> Option<CellStyle> {
        self.styles.get(&index).map(|(style, _)| *style)
    }

    /// What was typed in the cell: its formula, with its `=`, or its value as it would be typed.
    pub fn input(&self, sheet: u32, row: i32, column: i32) -> Option<String> {
        self.model.get_cell_content(sheet, row, column).ok()
    }

    /// Puts `input` in the cell as if it were typed there, then evaluates the workbook again. A formula that doesn't
    /// parse still goes in, and shows as an error, as in Excel.
    pub fn set_input(&mut self, sheet: u32, row: i32, column: i32, input: &str) -> Result<(), String> {
        unpanicked(|| self.model.set_user_input(sheet, row, column, input))
    }

    /// Takes back the last change and puts `input` in the cell in its place, then evaluates the workbook once, so that
    /// undo takes both back as one change: for a value dragged through many, as a slider does. With no change to take
    /// back, it's `set_input`.
    pub fn replace_last_input(&mut self, sheet: u32, row: i32, column: i32, input: &str) -> Result<(), String> {
        // The change is taken back with evaluation paused, since the new input is evaluated a moment later.
        self.model.pause_evaluation();
        let undone = unpanicked(|| self.model.undo());
        self.model.resume_evaluation();
        undone?;
        let replaced = self.set_input(sheet, row, column, input);
        if replaced.is_err() {
            // A cell that doesn't exist leaves the workbook as it was, the change taken back made again.
            self.redo();
        }
        replaced
    }

    pub fn undo(&mut self) -> bool {
        self.model.undo().is_ok()
    }

    pub fn redo(&mut self) -> bool {
        self.model.redo().is_ok()
    }

    pub fn can_undo(&self) -> bool {
        self.model.can_undo()
    }

    pub fn can_redo(&self) -> bool {
        self.model.can_redo()
    }

    /// The workbook as an Excel file.
    pub fn xlsx(&self) -> Result<Vec<u8>, String> {
        unpanicked(|| {
            save_xlsx_to_writer(self.model.get_model(), Cursor::new(Vec::new()))
                .map(Cursor::into_inner)
                .map_err(|error| error.to_string())
        })
    }
}

/// Runs `work`, and turns a panic into its message. IronCalc unwraps in places while it reads and writes files, and a
/// panic that reached C would end the app and lose what was typed.
fn unpanicked<T>(work: impl FnOnce() -> Result<T, String>) -> Result<T, String> {
    panic::catch_unwind(AssertUnwindSafe(work)).unwrap_or_else(|payload| {
        let message = payload
            .downcast_ref::<&str>()
            .map(|message| (*message).to_owned())
            .or_else(|| payload.downcast_ref::<String>().cloned())
            .unwrap_or_else(|| "IronCalc failed, and didn't say why.".to_owned());
        Err(format!("IronCalc failed: {message}"))
    })
}

fn kind(cell: &Cell) -> CellKind {
    if matches!(cell, Cell::EmptyCell { .. }) {
        return CellKind::Empty;
    }
    match cell.get_type() {
        CellType::Number => CellKind::Number,
        CellType::Text | CellType::Array | CellType::CompoundData => CellKind::Text,
        CellType::LogicalValue => CellKind::Boolean,
        CellType::ErrorValue => CellKind::Error,
    }
}

/// The colour a number format names, such as red for negative amounts in `#,##0;[Red]-#,##0`, or 0 for none.
fn format_color(index: Option<i32>) -> u32 {
    // IronCalc's lexer numbers `[Color 1]` to `[Color 56]` from 1 too, clashing with the named colours after black, so
    // only the names are known.
    index
        .and_then(|index| usize::try_from(index).ok())
        .and_then(|index| FORMAT_COLORS.get(index).copied())
        .unwrap_or(0)
}

fn horizontal(alignment: &HorizontalAlignment) -> Horizontal {
    match alignment {
        HorizontalAlignment::General => Horizontal::General,
        // Filling repeats the text across the cell, and justifying spreads it over lines: both start at the left.
        HorizontalAlignment::Left
        | HorizontalAlignment::Fill
        | HorizontalAlignment::Justify
        | HorizontalAlignment::Distributed => Horizontal::Left,
        HorizontalAlignment::Center | HorizontalAlignment::CenterContinuous => Horizontal::Center,
        HorizontalAlignment::Right => Horizontal::Right,
    }
}

fn vertical(alignment: &VerticalAlignment) -> Vertical {
    match alignment {
        VerticalAlignment::Bottom => Vertical::Bottom,
        VerticalAlignment::Center | VerticalAlignment::Distributed | VerticalAlignment::Justify => Vertical::Center,
        VerticalAlignment::Top => Vertical::Top,
    }
}

fn width(style: &BorderStyle) -> u8 {
    match style {
        BorderStyle::Thin | BorderStyle::Dotted | BorderStyle::SlantDashDot => 1,
        BorderStyle::Medium
        | BorderStyle::MediumDashed
        | BorderStyle::MediumDashDotDot
        | BorderStyle::MediumDashDot => 2,
        BorderStyle::Thick | BorderStyle::Double => 3,
    }
}
