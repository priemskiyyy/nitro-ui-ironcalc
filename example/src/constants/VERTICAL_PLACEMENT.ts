import type { ViewProps } from "nitro-ui-renderer";
import type { VerticalAlignment } from "nitro-ui-ironcalc";

type Justification = NonNullable<
  NonNullable<ViewProps["layout"]>["justifyContent"]
>;

/** Where a cell's text sits up and down it, as a column lays it out. */
export const VERTICAL_PLACEMENT = {
  BOTTOM: "flex-end",
  CENTER: "center",
  TOP: "flex-start",
} satisfies Record<VerticalAlignment, Justification>;
