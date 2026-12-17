import { describe, expect, it } from "vitest";
import { goblinAction, goblinDelays } from "./goblin-art";

describe("animaciones del goblin de las ruinas", () => {
  it.each([
    [4, 2, "basicUp"],
    [4, 4, "basicDown"],
    [3, 3, "basic"],
    [5, 3, "basic"],
  ] as const)("apunta a (%i, %i) con %s", (x, y, action) => {
    expect(goblinAction({ x: 4, y: 3 }, { x, y })).toBe(action);
  });

  it.each([
    ["idle", 8, 640],
    ["walk", 12, 2000],
    ["basic", 11, 440],
    ["basicUp", 11, 440],
    ["basicDown", 11, 440],
  ] as const)("%s reproduce %i fotogramas en %i ms", (action, count, ms) => {
    const delays = goblinDelays[action];
    expect(delays).toHaveLength(count);
    expect(delays.every((delay) => delay > 0)).toBe(true);
    expect(
      delays.reduce<number>((total, delay) => total + delay, 0),
    ).toBeCloseTo(ms);
  });
});
