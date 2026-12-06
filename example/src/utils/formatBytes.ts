/** A file's size in KB, or MB from a thousand KB. */
export const formatBytes = (byteCount: number): string =>
  byteCount < 1_000_000
    ? `${Math.round(byteCount / 1000).toString()} KB`
    : `${(byteCount / 1_000_000).toFixed(1)} MB`;
