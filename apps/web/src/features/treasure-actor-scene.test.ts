import { describe, expect, it } from "vitest";
import type { Reward, Traveler } from "./treasure-actor-art";
import { drawTreasureActor } from "./treasure-actor-scene";

// Only the transform and rectangle operations used by the pixel art.
function frame(
  id: Traveler,
  ms: number,
  item?: Reward,
  opened = false,
  moon = false,
) {
  const stack: number[][] = [];
  let x = 0,
    y = 0,
    sx = 1,
    sy = 1,
    top = 136,
    hash = 0;
  const ctx = {
    globalAlpha: 1,
    fillStyle: "",
    clearRect() {},
    save() {
      stack.push([x, y, sx, sy, this.globalAlpha]);
    },
    restore() {
      [x, y, sx, sy, this.globalAlpha] = stack.pop()!;
    },
    translate(a: number, b: number) {
      x += a * sx;
      y += b * sy;
    },
    scale(a: number, b: number) {
      sx *= a;
      sy *= b;
    },
    fillRect(a: number, b: number, w: number, h: number) {
      const left = x + sx * a,
        right = left + sx * w,
        t = y + sy * b;
      if (
        Math.min(left, right) < 0 ||
        Math.max(left, right) > 128 ||
        t < 0 ||
        t + sy * h > 136 ||
        !this.fillStyle
      )
        throw new Error(`Invalid pixel block for ${id} @ ${ms}ms`);
      top = Math.min(top, t);
      hash =
        (Math.imul(hash, 31) +
          left * 128 +
          t +
          Number.parseInt(this.fillStyle.slice(1), 16)) |
        0;
    },
  };
  drawTreasureActor(
    ctx as unknown as CanvasRenderingContext2D,
    id,
    item,
    ms,
    moon,
    opened,
  );
  return { top, hash, depth: stack.length };
}

const weapon = { slot: "weapon", definitionId: "reward" } as const;
describe("treasure actor", () => {
  it.each(["warrior", "mage", "paladin", "archer"] as const)(
    "keeps %s and the burst in frame and holds the prize",
    (id) => {
      for (let ms = 0; ms < 3000; ms += 32)
        expect(frame(id, ms, weapon).depth).toBe(0);
      expect(frame(id, 1750, weapon).top).toBeLessThan(8);
      expect(frame(id, 3000, weapon)).toEqual(frame(id, 5000, weapon));
      expect(frame(id, 0).top).toBeGreaterThan(20);
    },
  );
  it("distinguishes opened empty chests and both rooms", () => {
    expect(
      new Set(
        [
          frame("mage", 0),
          frame("mage", 0, undefined, true),
          frame("mage", 0, undefined, true, true),
        ].map((f) => f.hash),
      ).size,
    ).toBe(3);
  });
  it("uses different art for each equipment slot and crown", () => {
    expect(
      frame("mage", 3000, {
        slot: "helmet",
        definitionId: "treasure-mage-set-crown-agility",
      }),
    ).toEqual(
      frame("mage", 3000, { slot: "helmet", definitionId: "mage-set-crown" }),
    );
    const hashes = new Set<number>();
    for (const slot of [
      "weapon",
      "boots",
      "helmet",
      "pants",
      "gloves",
      "chest",
      null,
    ] as const)
      hashes.add(frame("mage", 3000, { slot, definitionId: "piece" }).hash);
    hashes.add(
      frame("mage", 3000, { slot: "helmet", definitionId: "mage-crown" }).hash,
    );
    expect(hashes.size).toBe(8);
  });
});
