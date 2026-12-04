import { describe, expect, it } from "vitest";
import { getCameraShakeAmplitude, REDUCED_SHAKE_SCALE } from "./camera";

describe("camera shake accessibility", () => {
  it.each([
    ["collision", 0.55],
    ["monster proximity", 0.18],
    ["capture", 0.95],
  ])("greatly reduces %s shake without changing normal shake", (_, shake) => {
    expect(getCameraShakeAmplitude(shake, false)).toBe(shake);
    expect(getCameraShakeAmplitude(shake, true)).toBeCloseTo(shake * REDUCED_SHAKE_SCALE);
  });

  it("never produces negative shake", () => {
    expect(getCameraShakeAmplitude(-0.2, true)).toBe(0);
  });
});
