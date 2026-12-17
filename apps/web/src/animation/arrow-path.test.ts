import { describe, expect, it } from "vitest";
import { arrowPosition } from "./arrow-path";

describe("trayectoria local de la flecha", () => {
  it.each([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
  ])("apunta a la casilla vecina (%i, %i)", (dx, dy) => {
    const direction = Math.atan2(dy, dx);
    const { x, y, angle } = arrowPosition(
      70 * Math.hypot(dx, dy),
      1,
      direction,
    );
    const tipX =
      x * Math.cos(direction) -
      y * Math.sin(direction) +
      20 * Math.cos(direction + angle);
    const tipY =
      x * Math.sin(direction) +
      y * Math.cos(direction) +
      20 * Math.sin(direction + angle);
    expect(tipX).toBeCloseTo(dx * 70);
    expect(tipY).toBeCloseTo(dy * 70);
  });
  it.each([70, 99, 140, 210])(
    "la punta alcanza el blanco a %i px sin rebasarlo",
    (distance) => {
      for (let step = 0; step <= 100; step++) {
        const { x, y, angle } = arrowPosition(distance, step / 100);
        expect(Number.isFinite(y)).toBe(true);
        const tip = x + 20 * Math.cos(angle);
        expect(tip).toBeLessThanOrEqual(distance + 1e-8);
      }
      const end = arrowPosition(distance, 1);
      expect(end.x).toBeCloseTo(distance - 20);
      expect(end.y).toBeCloseTo(0);
      expect(end.angle).toBeCloseTo(0);
    },
  );
});
