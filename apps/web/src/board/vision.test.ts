import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import type { EnemyView } from "@umbral/protocol";
import { paintCones, updateVisionMarker, visionPlan } from "./vision";
import { delaysAttack } from "./outcome-presentation";

const enemy: EnemyView = {
  id: "enemy",
  archetypeId: "goblin",
  name: "Goblin",
  hp: 12,
  maxHp: 12,
  x: 0,
  y: 0,
};
const searching: EnemyView = {
  ...enemy,
  vision: {
    facing: "E",
    state: "searching",
    cells: [
      { x: 1, y: 0 },
      { x: 3, y: 0 },
    ],
  },
};
const alert: EnemyView = {
  ...enemy,
  id: "other",
  x: 1,
  y: 1,
  vision: {
    facing: "N",
    state: "alert",
    cells: [
      { x: 1, y: 0 },
      { x: 1, y: -1 },
    ],
  },
};

describe("percepción de los enemigos en la mesa", () => {
  it("conserva las casillas exactas, no interpola huecos ni acumula tintes", () => {
    const plan = visionPlan([searching, alert]);
    expect(plan.cells.size).toBe(3);
    expect(plan.cells.has("2,0")).toBe(false);
    expect(plan.cells.get("1,0")?.state).toBe("alert");
    expect(plan.cells.get("1,-1")?.state).toBe("alert");
    expect(plan.cells.get("3,0")?.state).toBe("searching");
    expect(visionPlan([alert, searching]).cells).toEqual(plan.cells);
    expect([plan.searching, plan.alert]).toEqual([1, 1]);
  });
  it("ignora caídos y respeta las vistas sin visión", () => {
    const plan = visionPlan([enemy, { ...alert, hp: 0 }]);
    expect(plan.cells.size).toBe(0);
    expect(plan.watchers.size).toBe(0);
  });
  it("dibuja cada casilla una vez y limpia al desaparecer el campo visual", () => {
    const data = new Map<string, string>();
    const graphics = {
      getData: (k: string) => data.get(k),
      setData: (k: string, v: string) => data.set(k, v),
      clear: vi.fn().mockReturnThis(),
      fillStyle: vi.fn().mockReturnThis(),
      fillRect: vi.fn(),
      lineStyle: vi.fn().mockReturnThis(),
      lineBetween: vi.fn(),
    };
    const layer = graphics as unknown as Phaser.GameObjects.Graphics;
    paintCones(layer, [searching], visionPlan([searching]));
    paintCones(layer, [searching], visionPlan([searching]));
    expect(graphics.clear).toHaveBeenCalledTimes(1);
    expect(
      graphics.fillRect.mock.calls.filter((c) => c[2] === 68 && c[3] === 68),
    ).toEqual([
      [101, 31, 68, 68],
      [241, 31, 68, 68],
    ]);
    paintCones(layer, [], visionPlan([]));
    expect(graphics.clear).toHaveBeenCalledTimes(2);
  });
  it("retira el marcador al volver al reposo", () => {
    const destroy = vi.fn();
    updateVisionMarker(
      {} as Phaser.Scene,
      {
        getByName: () => ({ destroy }),
      } as unknown as Phaser.GameObjects.Container,
      { state: "idle", facing: "S", cells: [] },
      -48,
      false,
    );
    expect(destroy).toHaveBeenCalledOnce();
  });
});

it("espera el D20 de sorpresa incluso si la defensa absorbe todo, sin sumar una segunda espera", () => {
  const roll = { id: "r", kind: "ATTACK_D20", text: "" };
  expect(delaysAttack(roll)).toBe(false);
  expect(delaysAttack({ ...roll, surprise: true, amount: 0 })).toBe(true);
  expect(delaysAttack({ ...roll, surprise: true, outcome: "critical" })).toBe(
    true,
  );
  expect(delaysAttack({ ...roll, kind: "ATTACK", surprise: true })).toBe(false);
  expect(delaysAttack({ ...roll, kind: "ATTACK_D6" })).toBe(true);
});
