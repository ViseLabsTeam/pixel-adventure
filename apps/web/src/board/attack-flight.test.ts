import { assert, describe, expect, it } from "vitest";
import { flightPlan } from "./attack-flight";

const origin = { x: 140, y: 210 };
const target = { x: 280, y: 140 };

describe("proyectiles de enemigos", () => {
  it.each([
    ["goblin-archer", "arrow", 750, 460],
    ["wisp", "orb", 800, 400],
    ["goblin-archer", "arrow", 300, 184],
  ] as const)(
    "%s lanza un proyectil %s que llega al final del ataque de %i ms",
    (type, kind, durationMs, releaseMs) => {
      const plan = flightPlan(type, origin, target, durationMs);
      assert.isDefined(plan);
      expect(plan.kind).toBe(kind);
      expect(plan.delay).toBeCloseTo(releaseMs);
      expect(plan.duration).toBeGreaterThan(0);
      expect(plan.delay + plan.duration).toBeCloseTo(durationMs);
    },
  );

  it.each([
    [210, 210, 0, "basic"],
    [70, 210, Math.PI, "basic"],
    [140, 140, -Math.PI / 2, "basicUp"],
    [140, 280, Math.PI / 2, "basicDown"],
    [70, 140, (-3 * Math.PI) / 4, "basic"],
    [210, 280, Math.PI / 4, "basic"],
  ] as const)(
    "apunta a la casilla (%i, %i) en el tablero",
    (x, y, angle, action) => {
      const arrow = flightPlan("goblin-archer", origin, { x, y }, 750);
      expect(arrow?.angle).toBeCloseTo(angle);
      expect(arrow?.action).toBe(action);
      expect(flightPlan("wisp", origin, { x, y }, 800)?.action).toBe("basic");
    },
  );

  it("omite el vuelo sin proyectil, desplazamiento o tiempo disponible", () => {
    expect(flightPlan("goblin", origin, target, 440)).toBeUndefined();
    expect(flightPlan("wisp", origin, origin, 800)).toBeUndefined();
    expect(flightPlan("goblin-archer", origin, target, 0)).toBeUndefined();
    expect(flightPlan("wisp", origin, target, -1)).toBeUndefined();
  });
});
