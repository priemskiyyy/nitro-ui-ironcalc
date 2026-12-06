/** Milliseconds as the status line shows them: one decimal under 10 ms, whole ones above. */
export const formatMilliseconds = (milliseconds: number): string =>
  milliseconds < 10
    ? `${milliseconds.toFixed(1)} ms`
    : `${Math.round(milliseconds).toString()} ms`;
