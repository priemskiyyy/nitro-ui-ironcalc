import type { Status } from "types/Status";
import { assertUnreachable } from "utils/assertUnreachable";
import { formatBytes } from "utils/formatBytes";
import { formatMilliseconds } from "utils/formatMilliseconds";

/** What the status line says about what happened last. */
export const describeStatus = (status: Status): string => {
  if (status.type === "OPENED") {
    return `Opened ${formatBytes(status.byteCount)} in ${formatMilliseconds(status.milliseconds)}`;
  }
  if (status.type === "RECALCULATED") {
    const cells =
      status.changedCount === 1
        ? "1 cell"
        : `${status.changedCount.toString()} cells`;
    return `Recalculated in ${formatMilliseconds(status.milliseconds)}, ${cells} on screen changed`;
  }
  if (status.type === "EXPORTED") {
    return `Saved ${formatBytes(status.byteCount)} in ${formatMilliseconds(status.milliseconds)}`;
  }
  if (status.type === "FAILED") {
    return status.message;
  }
  return assertUnreachable(status);
};
