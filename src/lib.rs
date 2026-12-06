//! IronCalc on the phone: an Excel workbook opened, edited and saved again, with every formula worked out on the
//! device.
//!
//! A [`IronCalcWorkbook`] holds one workbook. The Swift and Kotlin modules open one from an xlsx file, read the cells on
//! screen a block at a time, put what's typed in a cell and evaluate the workbook again, and write it back as xlsx, all
//! on a thread of their own, through the C functions in [`abi`].

mod abi;
mod workbook;

pub use abi::*;
