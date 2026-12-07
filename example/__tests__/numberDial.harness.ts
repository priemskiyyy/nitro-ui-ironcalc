import { describe, expect, it } from "nitro-ui-harness";

import { dialStep } from "utils/dialStep";
import { plainNumber } from "utils/plainNumber";
import { steppedInput } from "utils/steppedInput";

describe("plainNumber", () => {
  it("reads whole numbers, decimals and negatives as typed in a cell", () => {
    expect(plainNumber("3200")).toBe(3200);
    expect(plainNumber("0.15")).toBe(0.15);
    expect(plainNumber("-12.5")).toBe(-12.5);
  });

  it("leaves formulas, text, dates, truth values and empty cells alone", () => {
    expect(plainNumber("=B3*12")).toBeUndefined();
    expect(plainNumber("Rent")).toBeUndefined();
    expect(plainNumber("12 apples")).toBeUndefined();
    expect(plainNumber("2026-12-07")).toBeUndefined();
    expect(plainNumber("TRUE")).toBeUndefined();
    expect(plainNumber("")).toBeUndefined();
  });
});

describe("dialStep", () => {
  it("steps by a twentieth of the number's order of magnitude", () => {
    expect(dialStep(3200)).toBe(50);
    expect(dialStep(76.5)).toBe(0.5);
    expect(dialStep(0.15)).toBe(0.005);
    expect(dialStep(-1100)).toBe(50);
  });

  it("steps a small whole number and zero by 1", () => {
    expect(dialStep(3)).toBe(1);
    expect(dialStep(0)).toBe(1);
  });
});

describe("steppedInput", () => {
  it("moves a number by whole steps either way", () => {
    expect(steppedInput(3200, 50, 16)).toBe("4000");
    expect(steppedInput(3200, 50, -10)).toBe("2700");
  });

  it("writes the sum without a binary fraction's noise", () => {
    expect(steppedInput(0.15, 0.005, 3)).toBe("0.165");
    expect(steppedInput(0.1, 0.1, 2)).toBe("0.3");
    expect(steppedInput(76.5, 0.5, -153)).toBe("0");
  });
});
