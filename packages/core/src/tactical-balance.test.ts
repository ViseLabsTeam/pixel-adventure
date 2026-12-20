import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateStage,
  validateCombat,
  type Action,
  type ClassId,
  type Game,
} from "./index";
import { strikePower, incomingStrike } from "./tactical-balance";

function run(g: Game, action: Action, id: string | null = null) {
  const next = resolve(
    g,
    id,
    action,
    prototype,
    (n) => (n === 20 ? 20 : 1),
    g.wheel?.startsAt ?? 1000,
  );
  validateStage(next, prototype);
  validateCombat(next, prototype);
  return next;
}

function start(first: ClassId = "mage") {
  let g = createGame("traps", "ABC234", prototype);
  enableDungeon(g, prototype, 1, "normal");
  g.tactical = true;
  g = addPlayer(g, "a", "Ada", first, prototype);
  g = addPlayer(
    g,
    "b",
    "Bea",
    first === "warrior" ? "mage" : "warrior",
    prototype,
  );
  return run(g, { type: "START" });
}

it.each([
  ["mage", 0.85, 25],
  ["necromancer", 0.85, 25],
  ["archer", 0.9, 25],
  ["bard", 0.9, 23],
  ["warrior", 1, 20],
  ["paladin", 1, 20],
  ["druid", 1, 20],
] as const)(
  "ajusta los golpes de %s solo en combate táctico",
  (kind, mult, received) => {
    const g = start(kind),
      p = g.players[0];
    const power = p.stats.damageMultiplier!;
    expect(strikePower(g, p)).toBeCloseTo(power * mult);
    expect(incomingStrike(g, p, 20)).toBe(received);
    expect(incomingStrike(g, p, 0)).toBe(0);
    delete g.tactical;
    expect(strikePower(g, p)).toBe(power);
    expect(incomingStrike(g, p, 20)).toBe(20);
  },
);

it("reserva una sola poción por persona antes de confirmar sin gastar la orden", () => {
  let g = start();
  const p = g.players[1];
  p.hp = 1;
  const source = p.potions.find(Boolean)!;
  expect(source).toBeTruthy();
  const use = { type: "USE_ITEM", itemId: source } as const;
  g = run(g, use, p.id);
  expect(g.players[1].hp).toBeGreaterThan(1);
  expect(g.actionUsed).toBe(false);
  expect(() => run(g, use, p.id)).toThrow(
    expect.objectContaining({ code: "ACTION_USED" }),
  );
  g = run(g, { type: "PLAN_MOVE", x: p.x, y: p.y }, p.id);
  expect(() => run(g, use, p.id)).toThrow(
    expect.objectContaining({ code: "WRONG_PHASE" }),
  );
});

const advance = { type: "ADVANCE_PLAN" } as const;
function lastEnemy(g: Game) {
  Object.assign(g.enemies[0], { x: 3, y: 3, hp: 1 });
  for (const enemy of g.enemies.slice(1)) enemy.hp = 0;
  g = run(g, advance);
  g = run(g, advance);
  expect(g.plan!.orders[0].order.kind).toBe("attack");
  g = run(g, advance);
  expect(g.wheel?.kind).toBe("attack");
  return run(g, { type: "STOP_WHEEL" }, "a");
}

it("completa las nueve últimas bajas, recompensas, Anfitrión y revancha con planes independientes", () => {
  let g = start();
  for (let i = 0; i < 9; i++) {
    expect(g.plan).toMatchObject({
      step: "position",
      moves: [],
      orders: [],
      sprung: [],
    });
    expect(g.plan!.traps.length).toBeGreaterThan(0);
    g = lastEnemy(g);
    expect(g.dungeon?.treasure).toBe(true);
    expect(g.plan).toBeUndefined();
    for (const p of g.players) {
      if (!p.inventory.includes(null))
        g = run(g, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
      g = run(g, { type: "OPEN_TREASURE", potion: null }, p.id);
      g = run(g, { type: "READY_ROOM" }, p.id);
    }
  }
  expect(g.status).toBe("WON");
  g = run(g, { type: "HOST_DUEL" });
  expect(g.plan?.step).toBe("position");
  g = lastEnemy(g);
  expect(g.status).toBe("WON");
  expect(g.plan).toBeUndefined();
  g = run(g, { type: "REMATCH" });
  expect(g.tactical).toBe(true);
  expect(run(g, { type: "START" }).plan?.step).toBe("position");
});

it("no se puede forjar una orden para la ruleta en curso ni reenviar la del héroe anterior", () => {
  let g = start("archer");
  g = run(run(run(g, advance), advance), advance);
  expect(g.wheel?.kind).toBe("attack");
  g.plan!.orders[0].order = { kind: "pass" };
  expect(() => validateCombat(g, prototype)).toThrow(
    expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
  );
});
