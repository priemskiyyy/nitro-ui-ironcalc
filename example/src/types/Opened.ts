import type { Document } from "utils/createDocument";

/** The workbook the app shows, once IronCalc has opened it. */
export type Opened =
  | { status: "OPENING"; fileName: string }
  | { status: "OPEN"; document: Document }
  | { status: "FAILED"; fileName: string; message: string };
