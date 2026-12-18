import { it, expect } from "vitest";
import { forgeActor } from "./forge-art";

it.each([
  "ash-miner",
  "iron-warden",
  "lava-imp",
  "ember-smith",
  "varkhul",
] as const)("dibuja %s y conduce sus efectos a la casilla real", (kind) => {
  let x = 0,
    y = 0,
    stack = 0,
    zoom = 1;
  const ctx = {
    save() {
      stack++;
    },
    restore() {
      stack--;
    },
    translate() {},
    rotate() {},
    scale(z: number) {
      zoom = z;
    },
    fillStyle: "",
    fillRect(a: number, b: number) {
      if (!this.fillStyle) throw new Error("color inválido");
      x = Math.max(x, a * zoom);
      y = Math.max(y, b * zoom);
    },
  };
  const brush = ctx as unknown as CanvasRenderingContext2D;
  const draw = forgeActor(kind);
  for (const action of ["idle", "walk", "basic"])
    for (let t = 0; t < 1200; t += 100) draw(brush, action, t, 70, 0, false);
  expect(stack).toBe(0);
  x = 0;
  y = 0;
  draw(brush, "basic", 1065, 70, 140, true, false, true);
  expect(x).toBeGreaterThanOrEqual(62);
  expect(y).toBeGreaterThanOrEqual(132);
  expect(stack).toBe(0);
});
