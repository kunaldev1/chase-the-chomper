import { describe, expect, it } from "vitest";
import { PROFILES, guessLevel, parseQuality, stepDown } from "./quality";

describe("quality", () => {
  it("steps down one level at a time and stops at low", () => {
    expect(stepDown("high")).toBe("medium");
    expect(stepDown("medium")).toBe("low");
    expect(stepDown("low")).toBe("low");
  });

  it("guesses a lower level for weak and small devices", () => {
    expect(guessLevel({ cores: 12, memoryGb: 16, touch: false, smallScreen: false })).toBe("high");
    expect(guessLevel({ cores: 8, touch: true, smallScreen: true })).toBe("medium");
    expect(guessLevel({ cores: 4, memoryGb: 2, touch: true, smallScreen: true })).toBe("low");
    expect(guessLevel({})).toBe("high");
  });

  it("gets cheaper with each level", () => {
    expect(PROFILES.low.detail).toBeLessThan(PROFILES.medium.detail);
    expect(PROFILES.medium.detail).toBeLessThan(PROFILES.high.detail);
    expect(PROFILES.low.shadows).toBe(false);
    expect(PROFILES.low.dpr[1]).toBeLessThanOrEqual(PROFILES.high.dpr[1]);
  });

  it("reads saved choices safely", () => {
    expect(parseQuality(null)).toEqual({ setting: "auto", showFps: false });
    expect(parseQuality('{"setting":"low","showFps":true}')).toEqual({
      setting: "low",
      showFps: true,
    });
    expect(parseQuality('{"setting":"ultra"}').setting).toBe("auto");
    expect(parseQuality("nope").setting).toBe("auto");
  });
});
