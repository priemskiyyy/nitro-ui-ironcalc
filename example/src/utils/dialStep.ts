/**
 * How much a tick of the dial changes `value`: a twentieth of its order of magnitude, such as 50 for 3,200 and 0.005 for
 * 15%, and at least 1 for a whole number, so a drag moves a number of any size by about as much.
 */
export const dialStep = (value: number): number => {
  if (value === 0) {
    return 1;
  }
  const step = 10 ** Math.floor(Math.log10(Math.abs(value))) / 20;
  return Number.isInteger(value) ? Math.max(1, step) : step;
};
