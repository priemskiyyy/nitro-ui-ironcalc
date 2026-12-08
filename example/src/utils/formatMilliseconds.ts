/** Milliseconds as the status line shows them: one decimal under 10 ms, whole ones above. */
export const formatMilliseconds = (milliseconds: number): string => {
  // A small sheet is worked out in under 0.05 ms, and "0.0 ms" reads as if nothing ran.
  if (milliseconds < 0.05) {
    return "under 0.1 ms";
  }
  return milliseconds < 10
    ? `${milliseconds.toFixed(1)} ms`
    : `${Math.round(milliseconds).toString()} ms`;
};
