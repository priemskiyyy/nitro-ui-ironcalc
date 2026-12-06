import type { Sample } from "types/Sample";

/** The workbooks scripts/make-samples.py writes, which the app bundles. The first opens when the app starts. */
export const SAMPLES: Sample[] = [
  {
    fileName: "budget.xlsx",
    title: "Monthly budget",
    detail: "Formulas, number formats, frozen panes",
  },
  {
    fileName: "loan.xlsx",
    title: "Loan",
    detail: "PMT, EDATE and 300 payments",
  },
  {
    fileName: "sales.xlsx",
    title: "Sales",
    detail: "10,000 rows, XLOOKUP, SUMIF on another sheet",
  },
  {
    fileName: "features.xlsx",
    title: "Excel features",
    detail: "Merges, comments, a chart, a hidden sheet",
  },
];
