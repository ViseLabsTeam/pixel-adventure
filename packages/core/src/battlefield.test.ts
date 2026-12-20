import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  battlefield,
  createGame,
  createLab,
  enableDungeon,
  planView,
  resolve,
  runLab,
  validateCombat,
  validateStage,
  type Action,
  type Game,
  type LabCommands,
} from "./index";
import { applyEffect } from "./status-effects";
import { tacticalDamage } from "./dungeon-tactics";

const dice = () => 1;
const rolls = { attack: "hit", defense: "take", d20: 13, d6: 3 } as const;
const lab = (game: Game, orders: LabCommands) =>
  runLab(game, orders, rolls, prototype, dice);
const field = (game: Game) => battlefield(game, prototype)!;
const step = (game: Game, id: string | null, action: Action) =>
  resolve(game, id, action, prototype, dice, game.wheel?.startsAt ?? 1000);
const next = (game: Game) => step(game, null, { type: "ADVANCE_PLAN" });
const wall = { x: 4, y: 6 };
const demolish = {
  type: "PLAN_ATTACK",
  order: { kind: "break", ...wall },
} as const;
const incompatible = expect.objectContaining({ code: "INCOMPATIBLE_SAVE" });

function start() {
  let g = createGame("field", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g.tactical = true;
  for (const id of ["archer", "mage"] as const)
    g = addPlayer(g, id, id, id, prototype);
  g = step(g, null, { type: "START" });
  g = step(g, "archer", { type: "PLAN_MOVE", x: 3, y: 5 });
  return step(g, "mage", { type: "PLAN_MOVE", x: 4, y: 5 });
}

it("prevé la reanimación del élite en lugar de un golpe sin levantar al caído", () => {
  const game = start();
  const [caster, fallen] = game.enemies;
  caster.elite = "necromancer";
  fallen.hp = 0;
  expect(
    field(game).threats.find((t) => t.enemyId === caster.id),
  ).toMatchObject({ kind: "raise", targetId: fallen.id });
  expect(fallen.hp).toBe(0);
  fallen.revived = true;
  expect(
    field(game).threats.find((t) => t.enemyId === caster.id)?.kind,
  ).not.toBe("raise");
});

it("resuelve la demolición en orden de mesa una sola vez y permite pasar por los escombros", () => {
  const initial = start();
  const waiting = step(initial, "mage", demolish);
  expect(field(waiting)).toEqual(field(initial));
  expect(planView(waiting, "archer")).not.toHaveProperty("order");
  expect(field(waiting).options.map((o) => o.walls)).toEqual([[wall], [wall]]);
  expect(field(waiting).cover).toContainEqual({ x: 4, y: 5 });
  const ready = step(waiting, "archer", demolish);
  const saved = JSON.parse(JSON.stringify(next(ready))) as Game;
  expect(saved.wheel).toBeUndefined();
  expect(saved.activePlayerId).toBe("mage");
  expect(saved.players.map((p) => p.resource)).toEqual(
    ready.players.map((p) => p.resource),
  );
  expect(ready.map.walls).toContainEqual(wall);
  expect(saved.map.walls).not.toContainEqual(wall);
  expect(field(saved).rubble).toEqual([wall]);
  expect(field(saved).cover).not.toContainEqual({ x: 4, y: 5 });
  validateStage(saved, prototype);
  validateCombat(saved, prototype);
  let result = next(saved);
  expect(result.events.filter((e) => e.kind === "WALL_BREAK")).toMatchObject([
    { actorId: "archer", path: [wall] },
  ]);
  for (let i = 0; result.wheel && i < result.enemies.length; i++)
    result = step(result, result.wheel.playerId, { type: "STOP_WHEEL" });
  expect(planView(result, "mage")?.options).toContainEqual(wall);
  const moved = next(step(result, "mage", { type: "PLAN_MOVE", ...wall }));
  validateStage(moved, prototype);
  expect(moved.players[1]).toMatchObject(wall);
});

it("rechaza órdenes fuera de alcance, sobre suelo libre o detrás de otro muro", () => {
  const game = start();
  for (const cell of [
    { x: 4, y: 0 },
    { x: 3, y: 6 },
  ])
    expect(() =>
      step(game, "archer", {
        type: "PLAN_ATTACK",
        order: { kind: "break", ...cell },
      }),
    ).toThrow(expect.objectContaining({ code: "INVALID_TARGET" }));
  const forge = createLab(
    {
      stage: 3,
      room: 2,
      challenge: "normal",
      traps: false,
      heroes: [
        { classId: "archer", x: 3, y: 1, hpPercent: 100, resource: 100 },
      ],
      enemies: [{ kind: "goblin", x: 9, y: 5, hpPercent: 100, light: false }],
    },
    prototype,
    dice,
  );
  const options = field(forge).options[0].walls;
  expect(options).toContainEqual({ x: 3, y: 2 });
  expect(options).not.toContainEqual({ x: 3, y: 4 });
  expect(() =>
    step(next(forge), "archer", {
      type: "PLAN_ATTACK",
      order: { kind: "break", x: 3, y: 4 },
    }),
  ).toThrow(expect.objectContaining({ code: "INVALID_TARGET" }));
});

it("detecta cambios de muros, órdenes y orientaciones incompatibles al recuperar", () => {
  const queued = step(step(start(), "archer", demolish), "mage", demolish);
  const saved = next(queued);
  for (const broken of [
    undefined,
    [],
    [wall, wall],
    [{ x: 3, y: 6 }],
    [{ x: 4, y: 0 }],
  ]) {
    const copy = structuredClone(saved);
    copy.dungeon!.broken = broken;
    expect(() => validateStage(copy, prototype)).toThrow(incompatible);
  }
  const bad = structuredClone(queued);
  bad.plan!.orders[0].order = { kind: "break", x: 4, y: 0 };
  expect(() => validateCombat(bad, prototype)).toThrow(incompatible);
  const front = saved.plan!.front!;
  front[1] = front[0];
  expect(() => validateCombat(saved, prototype)).toThrow(incompatible);
});

function duel(x: number, enemyX: number, kind = "goblin-archer") {
  return createLab(
    {
      stage: 1,
      room: 1,
      challenge: "normal",
      traps: false,
      heroes: [{ classId: "archer", x, y: 1, hpPercent: 100, resource: 100 }],
      enemies: [{ kind, x: enemyX, y: 1, hpPercent: 100, light: false }],
    },
    prototype,
    dice,
  );
}

it("la espalda queda fijada antes de moverse y reemplaza el flanqueo en vez de sumarlo", () => {
  const g = createLab(
    {
      stage: 1,
      room: 1,
      challenge: "normal",
      traps: false,
      heroes: [
        { classId: "warrior", x: 2, y: 2, hpPercent: 100, resource: 100 },
        { classId: "archer", x: 1, y: 1, hpPercent: 100, resource: 100 },
      ],
      enemies: [{ kind: "goblin", x: 3, y: 1, hpPercent: 100, light: false }],
    },
    prototype,
    dice,
  );
  expect(field(g).threats[0].facing).toBe("W");
  const ready = lab(g, [
    { playerId: "warrior", x: 4, y: 1 },
    { playerId: "archer", x: 2, y: 1 },
  ]);
  expect(field(ready).options.map((o) => o.rear)).toEqual([["goblin"], []]);
  const [warrior, archer] = ready.players;
  expect(tacticalDamage(ready, warrior, ready.enemies[0], "basic")).toBe(4);
  expect(tacticalDamage(ready, archer, ready.enemies[0], "basic")).toBe(3);
  const messages = ready.events.filter((e) => e.kind === "TACTICS");
  expect(messages[0].text).toContain("Espalda +4");
  expect(messages[0].text).not.toContain("Flanqueo");
});

it("la cobertura descuenta tres del golpe directo a distancia en ambos sentidos", () => {
  function trade(x: number, enemyX: number) {
    const g = duel(x, enemyX);
    g.enemies[0].hp = g.enemies[0].maxHp = 100;
    applyEffect(g.enemies[0], "root", "archer");
    const ready = next(g);
    return lab(ready, [
      {
        playerId: "archer",
        order: { kind: "attack", targetId: "goblin-archer", ability: "basic" },
      },
    ]);
  }
  const open = trade(1, 3);
  const protectedHero = trade(4, 6);
  const protectedEnemy = trade(2, 4);
  const shot = (g: Game, id: string) =>
    g.labDamage!.find((hit) => hit.actorId === id && hit.d20)!;
  expect(shot(protectedEnemy, "archer").flat).toBe(
    shot(open, "archer").flat! - 3,
  );
  expect(shot(protectedHero, "goblin-archer").flat).toBe(
    shot(open, "goblin-archer").flat! - 3,
  );
  for (const result of [protectedHero, protectedEnemy])
    expect(
      result.events.some(
        (event) =>
          event.kind === "TACTICS" && event.text.includes("Cobertura −3"),
      ),
    ).toBe(true);
  expect(
    trade(3, 4).events.some((event) => event.text.includes("Cobertura")),
  ).toBe(false);
});

it("anticipa el desplazamiento real, las raíces, el aturdimiento y el ataque fuerte sin revelar trampas", () => {
  const g = duel(1, 8, "goblin");
  const before = structuredClone(g);
  const prediction = field(g).threats[0];
  expect(g).toEqual(before);
  expect(prediction).toMatchObject({ kind: "move", targetId: "archer" });
  const after = lab(next(g), [{ playerId: "archer", order: { kind: "pass" } }]);
  expect(after.enemies[0]).toMatchObject(prediction.end);
  applyEffect(g.enemies[0], "root", "archer");
  expect(field(g).threats[0]).toMatchObject({
    kind: "idle",
    end: { x: 8, y: 1 },
  });
  const boss = duel(1, 2, "final-boss");
  boss.enemies[0].hp = Math.floor(boss.enemies[0].maxHp / 2);
  expect(field(boss).threats[0]).toMatchObject({
    kind: "strong",
    targetId: "archer",
  });
  applyEffect(boss.enemies[0], "stun", "archer");
  expect(field(boss).threats[0]).toMatchObject({
    kind: "stun",
    targetId: null,
  });
  const campaign = start();
  const visible = field(campaign);
  campaign.plan!.traps = [];
  expect(field(campaign)).toEqual(visible);
});

it("un guardado previo mantiene sus reglas hasta la próxima ronda", () => {
  const g = duel(4, 6);
  delete g.plan!.front;
  validateCombat(g, prototype);
  expect(battlefield(g, prototype)).toBeUndefined();
  const ready = next(g);
  expect(() =>
    step(ready, "archer", {
      type: "PLAN_ATTACK",
      order: { kind: "break", x: 4, y: 0 },
    }),
  ).toThrow(expect.objectContaining({ code: "INVALID_TARGET" }));
  const result = lab(ready, [{ playerId: "archer", order: { kind: "pass" } }]);
  expect(result.events.some((e) => e.text.includes("Cobertura"))).toBe(false);
  expect(field(result).threats).toHaveLength(1);
});
