import type Phaser from "phaser";
import type { EnemyView } from "@umbral/protocol";
import { it, expect } from "vitest";
import { drawRemains, fallenEnemies } from "./remains";
import { drawHost } from "./host-art";

const goblin = {
  id: "guard",
  archetypeId: "goblin",
  hp: 0,
  maxHp: 20,
  x: 3,
  y: 1,
  name: "Guardia",
} satisfies EnemyView;
it("espera el impacto, conserva la casilla tras recargar y retira restos al revivir", () => {
  const list = [goblin];
  expect(fallenEnemies(list, new Map([["guard", 3]]))).toEqual([]);
  expect(fallenEnemies(list, new Map())).toEqual(list);
  expect(fallenEnemies([{ ...goblin, hp: 7 }], new Map())).toEqual([]);
  const dots: number[][] = [];
  const g = {
    clear() {
      dots.length = 0;
    },
    fillStyle(value: number) {
      expect(value).toBeTypeOf("number");
      return this;
    },
    fillRect(x: number, y: number) {
      dots.push([x, y]);
    },
    fillEllipse() {},
  };
  for (const archetypeId of [
    "goblin",
    "goblin-archer",
    "cursed-willow",
    "selene",
    "wisp",
    "ash-miner",
    "unknown",
    "snake",
    "host",
    "lava-imp",
  ]) {
    drawRemains(
      g as unknown as Phaser.GameObjects.Graphics,
      [{ ...goblin, archetypeId }],
      new Map(),
    );
    expect(dots.length).toBeGreaterThan(12);
    expect(
      dots.every(([x, y]) => x >= 240 && x < 310 && y >= 100 && y < 170),
    ).toBe(true);
  }
});
it("el impacto de los naipes aparece en el objetivo y no en un fallo", () => {
  const dots: number[][] = [];
  const c = {
    save() {},
    restore() {},
    fillRect(x: number, y: number) {
      dots.push([x, y]);
    },
  } as unknown as CanvasRenderingContext2D;
  drawHost(c, "basic", 760, -140, 70, true, false, true);
  expect(dots).toEqual([]);
  drawHost(c, "basic", 760, -140, 70, true, true, true);
  expect(dots.length).toBe(20);
  expect(dots.every(([x, y]) => x === -140 && y === 70)).toBe(true);
});
