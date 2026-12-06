/**
 * What the in-app benchmark times: the biggest sample, opened again and again, then a number in it changed and the
 * workbook exported, each a number of times. The number changed is the first sale's units, a plain number that its
 * revenue, the share of every sale and the summary's totals depend on.
 */
export const BENCHMARK = {
  FILE_NAME: "sales.xlsx",
  SHEET: 1,
  ROW: 2,
  COLUMN: 4,
  OPENS: 5,
  EDITS: 10,
  EXPORTS: 5,
} as const;
