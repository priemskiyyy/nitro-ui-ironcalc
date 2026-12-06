# /// script
# requires-python = ">=3.12"
# dependencies = ["openpyxl==3.1.5", "pillow==12.0.0"]
# ///
"""Writes the demo's sample workbooks with openpyxl, so they come from a writer other than IronCalc.

    uv run scripts/make-samples.py

The numbers are made up, and the sales come from a seeded generator, so the files are the same every run.
"""

import random
import re
import zipfile
from datetime import date, timedelta
from pathlib import Path

from openpyxl import Workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment
from openpyxl.drawing.image import Image
from openpyxl.formatting.rule import CellIsRule, ColorScaleRule
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from PIL import Image as Picture
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

SAMPLES = Path(__file__).parent.parent / "samples"
# When the files say they were saved, the same every run.
SAVED_AT = "2026-12-01T09:00:00Z"
ZIP_TIME = (2026, 12, 1, 9, 0, 0)
HEADER_FONT = Font(bold=True, color="FFFFFF")
HEADER_FILL = PatternFill("solid", start_color="2F5D50")
TOTAL_FONT = Font(bold=True)
TOTAL_BORDER = Border(top=Side(style="thin"))
EUROS = '#,##0.00 "€"'
EUROS_RED_BELOW_ZERO = '#,##0.00 "€";[Red]-#,##0.00 "€"'
PERCENT = "0.0%"


def header(sheet, row, labels):
    for column, label in enumerate(labels, start=1):
        cell = sheet.cell(row=row, column=column, value=label)
        cell.font = HEADER_FONT
        cell.fill = HEADER_FILL
        cell.alignment = Alignment(horizontal="center")


def widths(sheet, values):
    for column, width in enumerate(values, start=1):
        sheet.column_dimensions[get_column_letter(column)].width = width


def budget():
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Budget"
    sheet["A1"] = "Household budget"
    sheet["A1"].font = Font(bold=True, size=14)
    sheet["A3"] = "Monthly income"
    sheet["B3"] = 3200
    sheet["B3"].number_format = EUROS
    sheet["A4"] = "Savings goal"
    sheet["B4"] = 0.15
    sheet["B4"].number_format = PERCENT
    header(sheet, 6, ["Category", "Planned", "Jan", "Feb", "Mar", "Average", "vs plan", "Share of income"])
    categories = [
        ("Rent", 1100, [1100, 1100, 1100]),
        ("Groceries", 420, [389.4, 455.1, 431.75]),
        ("Utilities", 160, [171.2, 158.9, 149.3]),
        ("Transport", 120, [96, 134.5, 88]),
        ("Phone and internet", 55, [54.99, 54.99, 54.99]),
        ("Insurance", 95, [95, 95, 95]),
        ("Eating out", 150, [182.3, 121.4, 210.65]),
        ("Clothes", 80, [0, 145.9, 39.99]),
        ("Gifts", 50, [0, 85, 25]),
        ("Fun", 100, [76.5, 112, 64.2]),
    ]
    first = 7
    for offset, (name, planned, months) in enumerate(categories):
        row = first + offset
        sheet.cell(row=row, column=1, value=name)
        sheet.cell(row=row, column=2, value=planned)
        for column, amount in enumerate(months, start=3):
            sheet.cell(row=row, column=column, value=amount)
        sheet.cell(row=row, column=6, value=f"=AVERAGE(C{row}:E{row})")
        sheet.cell(row=row, column=7, value=f"=F{row}-B{row}")
        sheet.cell(row=row, column=8, value=f"=F{row}/$B$3")
        for column in range(2, 7):
            sheet.cell(row=row, column=column).number_format = EUROS
        sheet.cell(row=row, column=7).number_format = EUROS_RED_BELOW_ZERO
        sheet.cell(row=row, column=8).number_format = PERCENT
    last = first + len(categories) - 1
    total = last + 1
    sheet.cell(row=total, column=1, value="Total spent")
    for column in range(2, 8):
        letter = get_column_letter(column)
        sheet.cell(row=total, column=column, value=f"=SUM({letter}{first}:{letter}{last})")
        sheet.cell(row=total, column=column).number_format = EUROS
    sheet.cell(row=total, column=8, value=f"=F{total}/$B$3")
    sheet.cell(row=total, column=8).number_format = PERCENT
    for column in range(1, 9):
        sheet.cell(row=total, column=column).font = TOTAL_FONT
        sheet.cell(row=total, column=column).border = TOTAL_BORDER
    left = total + 2
    rows = [
        ("Left each month", f"=$B$3-F{total}", EUROS),
        ("Saved, as a share", f"=B{left}/$B$3", PERCENT),
        ("Goal met?", f'=IF(B{left + 1}>=$B$4,"Yes","Not yet")', None),
        ("Saved in a year", f"=B{left}*12", EUROS),
        ("Biggest category", f"=INDEX(A{first}:A{last},MATCH(MAX(F{first}:F{last}),F{first}:F{last},0))", None),
        ("Over plan in", f'=COUNTIF(G{first}:G{last},">0")&" categories"', None),
    ]
    for offset, (label, formula, number_format) in enumerate(rows):
        row = left + offset
        sheet.cell(row=row, column=1, value=label).font = TOTAL_FONT
        cell = sheet.cell(row=row, column=2, value=formula)
        if number_format is not None:
            cell.number_format = number_format
    widths(sheet, [24, 13, 12, 12, 12, 13, 12, 16])
    sheet.freeze_panes = "B7"
    workbook.save(SAMPLES / "budget.xlsx")
    settle(SAMPLES / "budget.xlsx")


def loan():
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Loan"
    sheet["A1"] = "Loan calculator"
    sheet["A1"].font = Font(bold=True, size=16)
    inputs = [
        ("Amount", 250000, EUROS),
        ("Yearly interest", 0.039, "0.00%"),
        ("Years", 25, "0"),
        ("Start", date(2027, 1, 1), "mmm yyyy"),
    ]
    for offset, (label, value, number_format) in enumerate(inputs):
        row = 3 + offset
        sheet.cell(row=row, column=1, value=label).font = TOTAL_FONT
        cell = sheet.cell(row=row, column=2, value=value)
        cell.number_format = number_format
    sheet["D3"] = "Monthly payment"
    sheet["E3"] = "=-PMT(B4/12,B5*12,B3)"
    sheet["D4"] = "Total paid"
    sheet["E4"] = "=E3*B5*12"
    sheet["D5"] = "Total interest"
    sheet["E5"] = "=E4-B3"
    sheet["D6"] = "Interest share"
    sheet["E6"] = "=E5/E4"
    for row in range(3, 7):
        sheet.cell(row=row, column=4).font = TOTAL_FONT
        sheet.cell(row=row, column=5).number_format = EUROS
    sheet["E6"].number_format = PERCENT
    header(sheet, 8, ["Month", "Date", "Opening", "Payment", "Interest", "Principal", "Closing"])
    first = 9
    months = 25 * 12
    for month in range(1, months + 1):
        row = first + month - 1
        sheet.cell(row=row, column=1, value=month)
        sheet.cell(row=row, column=2, value=f"=EDATE($B$6,A{row}-1)").number_format = "mmm yyyy"
        opening = "=$B$3" if month == 1 else f"=G{row - 1}"
        sheet.cell(row=row, column=3, value=opening)
        sheet.cell(row=row, column=4, value=f"=IF(C{row}>0.005,MIN($E$3,C{row}*(1+$B$4/12)),0)")
        sheet.cell(row=row, column=5, value=f"=C{row}*$B$4/12")
        sheet.cell(row=row, column=6, value=f"=D{row}-E{row}")
        sheet.cell(row=row, column=7, value=f"=C{row}-F{row}")
        for column in range(3, 8):
            sheet.cell(row=row, column=column).number_format = EUROS
    widths(sheet, [16, 12, 14, 16, 14, 14, 14])
    sheet.freeze_panes = "A9"
    workbook.save(SAMPLES / "loan.xlsx")
    settle(SAMPLES / "loan.xlsx")


def sales():
    generator = random.Random(2027)
    workbook = Workbook()
    table = workbook.active
    table.title = "Sales"
    products = [
        ("Espresso beans", 14.5),
        ("Filter beans", 11.9),
        ("Grinder", 89),
        ("Kettle", 49.9),
        ("Pour-over set", 34),
        ("Mug", 9.5),
        ("Scale", 27.9),
        ("Milk frother", 39),
    ]
    regions = ["North", "South", "East", "West"]
    header(table, 1, ["Date", "Region", "Product", "Units", "Price", "Revenue", "Share"])
    first = 2
    count = 10000
    last = first + count - 1
    start = date(2026, 1, 1)
    for index in range(count):
        row = first + index
        product = generator.choice(products)[0]
        table.cell(row=row, column=1, value=start + timedelta(days=index * 365 // count)).number_format = "dd.mm.yyyy"
        table.cell(row=row, column=2, value=generator.choice(regions))
        table.cell(row=row, column=3, value=product)
        table.cell(row=row, column=4, value=generator.randint(1, 12))
        table.cell(row=row, column=5, value=f"=_xlfn.XLOOKUP(C{row},Prices!$A$2:$A$9,Prices!$B$2:$B$9)").number_format = EUROS
        table.cell(row=row, column=6, value=f"=D{row}*E{row}").number_format = EUROS
        table.cell(row=row, column=7, value=f"=F{row}/Summary!$B$12").number_format = "0.000%"
    widths(table, [12, 10, 18, 8, 12, 13, 10])
    table.freeze_panes = "A2"

    prices = workbook.create_sheet("Prices")
    header(prices, 1, ["Product", "Price"])
    for offset, (name, price) in enumerate(products):
        prices.cell(row=2 + offset, column=1, value=name)
        prices.cell(row=2 + offset, column=2, value=price).number_format = EUROS
    widths(prices, [18, 12])

    summary = workbook.create_sheet("Summary", 0)
    summary["A1"] = "Sales in 2026"
    summary["A1"].font = Font(bold=True, size=16)
    header(summary, 3, ["Region", "Revenue", "Units", "Share", "Orders"])
    for offset, region in enumerate(regions):
        row = 4 + offset
        summary.cell(row=row, column=1, value=region)
        summary.cell(row=row, column=2, value=f'=SUMIF(Sales!$B${first}:$B${last},A{row},Sales!$F${first}:$F${last})')
        summary.cell(row=row, column=3, value=f'=SUMIF(Sales!$B${first}:$B${last},A{row},Sales!$D${first}:$D${last})')
        summary.cell(row=row, column=4, value=f"=B{row}/$B$12")
        summary.cell(row=row, column=5, value=f'=COUNTIF(Sales!$B${first}:$B${last},A{row})')
        summary.cell(row=row, column=2).number_format = EUROS
        summary.cell(row=row, column=4).number_format = PERCENT
    summary["A12"] = "Total"
    summary["B12"] = f"=SUM(Sales!F{first}:F{last})"
    summary["C12"] = f"=SUM(Sales!D{first}:D{last})"
    summary["D12"] = "=SUM(D4:D7)"
    summary["E12"] = f"=COUNTA(Sales!A{first}:A{last})"
    summary["B12"].number_format = EUROS
    summary["D12"].number_format = PERCENT
    for column in range(1, 6):
        summary.cell(row=12, column=column).font = TOTAL_FONT
        summary.cell(row=12, column=column).border = TOTAL_BORDER
    header(summary, 14, ["Product", "Revenue", "Units", "Share", "Average order"])
    for offset, (name, _) in enumerate(products):
        row = 15 + offset
        summary.cell(row=row, column=1, value=name)
        summary.cell(row=row, column=2, value=f'=SUMIF(Sales!$C${first}:$C${last},A{row},Sales!$F${first}:$F${last})')
        summary.cell(row=row, column=3, value=f'=SUMIF(Sales!$C${first}:$C${last},A{row},Sales!$D${first}:$D${last})')
        summary.cell(row=row, column=4, value=f"=B{row}/$B$12")
        summary.cell(row=row, column=5, value=f"=B{row}/COUNTIF(Sales!$C${first}:$C${last},A{row})")
        summary.cell(row=row, column=2).number_format = EUROS
        summary.cell(row=row, column=4).number_format = PERCENT
        summary.cell(row=row, column=5).number_format = EUROS
    widths(summary, [18, 15, 10, 10, 15])
    workbook.save(SAMPLES / "sales.xlsx")
    settle(SAMPLES / "sales.xlsx")


def features():
    """Not for the demo: one of each Excel feature, to see which survive IronCalc's round trip."""
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Features"
    header(sheet, 1, ["Item", "Amount", "Double", "Note"])
    for row, (item, amount) in enumerate([("A", 10), ("B", 25), ("C", 7), ("D", 40)], start=2):
        sheet.cell(row=row, column=1, value=item)
        sheet.cell(row=row, column=2, value=amount)
        sheet.cell(row=row, column=3, value=f"=B{row}*2")
    sheet["A7"] = "Merged across"
    sheet.merge_cells("A7:D7")
    sheet["A8"] = "A link"
    sheet["A8"].hyperlink = "https://example.com"
    sheet["B2"].comment = Comment("A comment", "Sample")
    sheet["E1"] = "Date"
    sheet["E2"] = date(2027, 3, 14)
    sheet["E2"].number_format = "yyyy-mm-dd"
    sheet["F2"] = "=SUM(Amounts)"
    workbook.defined_names["Amounts"] = DefinedName("Amounts", attr_text="Features!$B$2:$B$5")
    validation = DataValidation(type="list", formula1='"Yes,No"', allow_blank=True)
    sheet.add_data_validation(validation)
    validation.add("D2:D5")
    sheet.conditional_formatting.add("B2:B5", CellIsRule(operator="greaterThan", formula=["20"], fill=HEADER_FILL))
    sheet.conditional_formatting.add("C2:C5", ColorScaleRule(start_type="min", start_color="FFFFFF", end_type="max", end_color="2F5D50"))
    sheet.auto_filter.ref = "A1:D5"
    chart = BarChart()
    chart.add_data(Reference(sheet, min_col=2, min_row=1, max_row=5), titles_from_data=True)
    chart.set_categories(Reference(sheet, min_col=1, min_row=2, max_row=5))
    sheet.add_chart(chart, "H2")
    picture = SAMPLES / "picture.png"
    Picture.new("RGB", (40, 40), (47, 93, 80)).save(picture)
    sheet.add_image(Image(picture), "H20")
    sheet.protection.sheet = True
    sheet.print_options.gridLines = True
    workbook.create_sheet("Hidden").sheet_state = "hidden"
    workbook["Hidden"]["A1"] = "=Features!B2+1"
    workbook.save(SAMPLES / "features.xlsx")
    picture.unlink()
    settle(SAMPLES / "features.xlsx", excel_style_comment_links)


def settle(path, rewrite=lambda name, data: data):
    """Rewrites the file with `rewrite` applied to each part, and with the times openpyxl stamps on a save, in its
    properties and on each part of the zip, set to one date, so each run writes the same bytes."""
    with zipfile.ZipFile(path) as archive:
        parts = [(info.filename, archive.read(info.filename)) for info in archive.infolist()]
    with zipfile.ZipFile(path, "w") as archive:
        for name, data in parts:
            if name == "docProps/core.xml":
                data = re.sub(rb"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ", SAVED_AT.encode(), data)
            # writestr takes a ZipInfo's own compression, which is none by default, over the archive's.
            part = zipfile.ZipInfo(name, date_time=ZIP_TIME)
            part.compress_type = zipfile.ZIP_DEFLATED
            archive.writestr(part, rewrite(name, data))


def excel_style_comment_links(name, data):
    """Points a sheet at its comments relative to itself, as Excel does. openpyxl writes the path from the root, and
    IronCalc 0.9.1 then fails to open the whole file, as it reads only relative paths for comments."""
    if name.startswith("xl/worksheets/_rels/"):
        return data.replace(b'Target="/xl/comments/', b'Target="../comments/')
    return data

budget()
loan()
sales()
features()
