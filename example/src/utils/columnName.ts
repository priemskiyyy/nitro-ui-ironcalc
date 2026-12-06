/** A column's letters as Excel names it, from 1: A to Z, then AA, AB and on. */
export const columnName = (column: number): string => {
  if (column < 1) {
    return "";
  }
  const letter = String.fromCharCode(65 + ((column - 1) % 26));
  return columnName(Math.floor((column - 1) / 26)) + letter;
};
