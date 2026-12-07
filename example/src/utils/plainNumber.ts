/** The number a cell's input is when it's a plain one, such as "3200" or "0.15", and not a formula, text or date. */
export const plainNumber = (input: string): number | undefined =>
  /^-?\d+(\.\d+)?$/.test(input) ? parseFloat(input) : undefined;
