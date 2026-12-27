import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type ClassId,
  type Game,
  type Ability,
} from "./index";
import { resolveHits } from "./resolve-hits";
import { applyEffect, findEffect } from "./status-effects";
import { expireEnemyEffects, hasComboPair } from "./combos";

function fight(...party: ClassId[]) {
  let g = createGame("combos", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g.tactical = true;
  for (const id of party) g = addPlayer(g, id, id, id, prototype);
  g = resolve(g, null, { type: "START" }, prototype, () => 1, 1000);
  g.map.walls = [];
  g.enemies = g.enemies.slice(0, 4);
  const points = [
    [3, 3],
    [5, 3],
    [3, 4],
    [4, 4],
  ];
  g.enemies.forEach((e, i) =>
    Object.assign(e, {
      x: points[i][0],
      y: points[i][1],
      hp: 100,
      maxHp: 100,
      defense: 0,
      resistance: 0,
    }),
  );
  g.labDamage = [];
  g.events = [];
  return g;
}

function hit(g: Game, hero: number, ability: Ability = "basic", count = 1) {
  const player = g.players[hero];
  const targets = g.enemies.slice(0, count);
  resolveHits(
    g,
    prototype,
    player,
    targets,
    {
      actorId: player.id,
      targetId: targets[0].id,
      d20: 15,
      ability,
    },
    3,
    true,
  );
}

it("consume la quemadura del Guerrero una sola vez, incluso con el área del Bardo", () => {
  const g = fight("warrior", "bard");
  const [target, far, near, diagonal] = g.enemies;
  hit(g, 0, "ultimate", 2);
  expireEnemyEffects(g, target);
  expect(findEffect(target, "burn")?.remaining).toBe(1);
  const before = target.hp;
  hit(g, 1, "ultimate", 2);
  expect(g.events.filter((e) => e.kind === "COMBO_EMBERS")).toHaveLength(1);
  expect(g.events.filter((e) => e.dice && e.kind === "ATTACK_D6")).toHaveLength(
    2,
  );
  expect(findEffect(target, "burn")).toBeUndefined();
  expect(findEffect(far, "burn")).toBeDefined();
  expect(findEffect(target, "stun")).toBeDefined();
  const direct = g.events.find(
    (e) =>
      e.kind === "ATTACK" && e.actorId === "bard" && e.targetId === target.id,
  )!;
  expect(target.hp).toBe(before - direct.amount! - 6);
  expect(near.hp).toBe(97);
  expect(diagonal.hp).toBe(100);
  expect(
    g.labDamage!.filter((e) => e.kind === "Acorde de brasas"),
  ).toMatchObject([
    { actorId: "bard", targetId: target.id, amount: 6 },
    { actorId: "bard", targetId: near.id, amount: 3 },
  ]);
  hit(g, 1);
  expect(g.events.filter((e) => e.kind === "COMBO_EMBERS")).toHaveLength(1);
});

it("conserva el salto de Juicio celeste al morir el marcado y registra la vida realmente perdida", () => {
  const g = fight("archer", "paladin");
  const [target, far, near, diagonal] = g.enemies;
  hit(g, 0, "special");
  expect(findEffect(target, "mark")?.sourceId).toBe("archer");
  target.hp = 1;
  near.hp = 2;
  hit(g, 1);
  expect([target.hp, far.hp, near.hp, diagonal.hp]).toEqual([0, 100, 0, 100]);
  expect(g.players[1].battleStats).toMatchObject({ damageDealt: 3, kills: 2 });
  expect(g.events.filter((e) => e.kind === "COMBO_JUDGMENT")).toMatchObject([
    { actorId: "paladin", targetId: target.id },
  ]);
  expect(g.events.filter((e) => e.kind === "STATUS_DAMAGE")).toMatchObject([
    { actorId: "paladin", targetId: near.id, amount: 2 },
  ]);
  expect(g.labDamage!.at(-1)).toMatchObject({
    kind: "Juicio celeste",
    targetId: near.id,
    amount: 4,
    before: 2,
    after: 0,
  });
});

it("aplica el multiplicador de la marca antes de consumirla y no salta tras el muro", () => {
  const g = fight("archer", "paladin");
  const [target, far, near, diagonal] = g.enemies;
  near.hp = diagonal.hp = 0;
  Object.assign(g.players[1], { x: 2, y: 3 });
  g.plan!.front!.find((entry) => entry.enemyId === target.id)!.facing = "W";
  g.map.walls.push({ x: 4, y: 3 });
  applyEffect(target, "mark", "archer");
  const classic = structuredClone(g);
  delete classic.plan!.front;
  hit(classic, 1);
  hit(g, 1);
  expect(classic.events.some((e) => e.kind.startsWith("COMBO_"))).toBe(false);
  expect(findEffect(classic.enemies[0], "mark")).toBeDefined();
  expect(findEffect(target, "mark")).toBeUndefined();
  expect(target.hp).toBe(classic.enemies[0].hp - 5);
  expect(far.hp).toBe(100);
});

it("no detona sin daño, con fuente incorrecta, ni junto con Melodía sagrada", () => {
  const g = fight("warrior", "bard", "paladin");
  const target = g.enemies[0];
  applyEffect(target, "burn", "paladin");
  hit(g, 1);
  applyEffect(target, "burn", "warrior");
  const { defense, resistance } = target;
  target.defense = target.resistance = 999;
  hit(g, 1);
  Object.assign(target, { defense, resistance });
  hit(g, 1, "special");
  expect(findEffect(target, "burn")?.sourceId).toBe("warrior");
  expect(
    g.events.filter((e) => e.kind.startsWith("COMBO_")).map((e) => e.kind),
  ).toEqual(["COMBO_MELODY"]);
});

it("Fractura espectral consume armadura rota del Guerrero una vez por área", () => {
  const g = fight("warrior", "necromancer");
  expect(hasComboPair(g)).toBe(true);
  const [target, other] = g.enemies;
  hit(g, 0, "special", 2);
  expireEnemyEffects(g, target);
  hit(g, 1, "special");
  expect(findEffect(target, "sunder")?.remaining).toBe(1);
  hit(g, 1, "ultimate", 2);
  expect(findEffect(target, "sunder")).toBeUndefined();
  expect(findEffect(other, "sunder")).toBeDefined();
  expect(g.events.filter((e) => e.kind === "COMBO_SHATTER")).toMatchObject([
    { actorId: "necromancer", targetId: target.id },
  ]);
  expect(
    g.labDamage!.filter((e) => e.kind === "Fractura espectral"),
  ).toMatchObject([{ amount: 9, targetId: target.id }]);
});

it("Flor de sangre cura a la Arquera con los PV que quita y respeta el tope de vida", () => {
  const g = fight("archer", "druid");
  expect(hasComboPair(g)).toBe(true);
  const archer = g.players[0];
  const target = g.enemies[0];
  hit(g, 0, "ultimate");
  archer.hp -= 2;
  hit(g, 1);
  expect(findEffect(target, "bleed")).toBeUndefined();
  expect(archer.hp).toBe(archer.stats.maxHp);
  expect(g.events.filter((e) => e.kind === "COMBO_BLOOM")).toHaveLength(1);
  expect(g.events.filter((e) => e.kind === "HEAL")).toMatchObject([
    { targetId: archer.id, amount: 2 },
  ]);
  expect(g.labDamage!.filter((e) => e.kind === "Flor de sangre")).toMatchObject(
    [{ amount: 5 }],
  );
  target.hp = target.maxHp;
  applyEffect(target, "bleed", "druid");
  hit(g, 1);
  expect(findEffect(target, "bleed")?.sourceId).toBe("druid");
  expect(g.events.filter((e) => e.kind === "COMBO_BLOOM")).toHaveLength(1);
});

it("en una formación antigua cura a la Arquera que causó el sangrado", () => {
  const g = fight("mage", "archer", "druid");
  const [first, source] = g.players;
  first.classId = "archer";
  first.hp -= 8;
  source.hp -= 8;
  hit(g, 1, "ultimate");
  hit(g, 2);
  expect(g.events.find((e) => e.kind === "HEAL")).toMatchObject({
    targetId: source.id,
    amount: 5,
  });
});
