/** `start` moved by `steps` of `step`, typed as a cell's input, without binary fractions' noise such as 0.15000000000000002. */
export const steppedInput = (
  start: number,
  step: number,
  steps: number
): string => {
  const decimals = Math.max(decimalsOf(start), decimalsOf(step));
  return parseFloat((start + steps * step).toFixed(decimals)).toString();
};

const decimalsOf = (value: number) =>
  value.toString().split(".")[1]?.length ?? 0;
