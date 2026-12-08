import { describe, expect, it } from "nitro-ui-harness";

import { formatMilliseconds } from "utils/formatMilliseconds";

describe("formatMilliseconds", () => {
  it("says under 0.1 ms for a time that one decimal would show as nothing", () => {
    expect(formatMilliseconds(0.04)).toBe("under 0.1 ms");
    expect(formatMilliseconds(0)).toBe("under 0.1 ms");
  });

  it("shows one decimal under 10 ms and whole milliseconds above", () => {
    expect(formatMilliseconds(0.05)).toBe("0.1 ms");
    expect(formatMilliseconds(2.04)).toBe("2.0 ms");
    expect(formatMilliseconds(252.4)).toBe("252 ms");
  });
});
