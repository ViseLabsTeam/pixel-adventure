import { describe, it, expect } from "vitest";
import { moonSanctuary, moonEnemies } from "@umbral/content";
import { prototype, spawnEnemy } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enablePerception,
  enableSanctuary,
  resolve,
  isStealth,
  validateStage,
  type Action,
  type Game,
  type Dice,
} from "./index";

const noDice: Dice = () => {
  throw new Error("Tirada inesperada");
};
function act(game: Game, action: Action, dice: Dice = noDice) {
  return resolve(game, game.activePlayerId, action, prototype, dice);
}
function portal() {
  let game = createGame("passage", "ABC234", prototype);
  game.stage = 1;
  game = addPlayer(game, "one", "Ada", "paladin", prototype);
  game = addPlayer(game, "two", "Bea", "warrior", prototype);
  game = addPlayer(game, "three", "Cora", "mage", prototype);
  const exit = game.zones.find((z) => z.kind === "exit")!;
  const [one, two, three] = game.players;
  Object.assign(one, {
    x: exit.x,
    y: exit.y,
    hp: one.hp - 7,
    resource: 200,
    progress: { xp: 25, talents: [] },
  });
  Object.assign(two, { x: exit.x, y: exit.y + 1, hp: two.hp - 4, resource: 0 });
  three.hp = 0;
  const itemId = one.inventory.find(
    (id) => id && game.items[id].slot === "weapon",
  )!;
  one.inventory[one.inventory.indexOf(itemId)] = null;
  one.equipment.weapon = itemId;
  for (const item of game.interactables)
    if (item.kind === "pillar") item.used = true;
  game.enemies = [
    { ...prototype.finalBoss, x: 0, y: 0, hp: 0 },
    spawnEnemy("goblin", 9, -18),
  ];
  enablePerception(game);
  return resolve(game, null, { type: "START" }, prototype, noDice);
}
const cross = { type: "INTERACT", targetId: "exit" } as const;
const end = { type: "END_TURN" } as const;

function expectSanctuarySites(game: Game) {
  expect(game.sanctuaryVersion).toBe(1);
  expect(game.chests).toEqual(prototype.sanctuary.chests);
  expect(game.interactables).toEqual(prototype.sanctuary.interactables);
  expect(game.zones).toEqual(prototype.sanctuary.zones);
  expect(game.fountainUsed).toEqual([]);
}

describe("viaje al santuario", () => {
  it("acredita la última baja del patio antes de sustituir a los enemigos cuando solo sobrevive quien cruzó", () => {
    const waiting = act(portal(), cross);
    const [traveler, last] = waiting.players;
    last.hp = 1;
    const burning = waiting.enemies[1];
    burning.hp = 2;
    burning.effects = [{ kind: "burn", sourceId: traveler.id, remaining: 1 }];
    waiting.map.walls = [];
    waiting.enemies.push({
      ...spawnEnemy("goblin", last.x + 1, last.y, "finisher"),
      awareness: { facing: "W" },
    });
    const arrived = act(waiting, end, (sides) => (sides === 20 ? 20 : 1));
    expect(arrived).toMatchObject({
      stage: 2,
      status: "ACTIVE",
      activePlayerId: traveler.id,
    });
    expect(arrived.players.map((p) => p.progress?.xp)).toEqual([50, 25, 25]);
    expect(arrived.players[0].battleStats).toMatchObject({
      kills: 1,
      damageDealt: 2,
    });
    expect(arrived.players.slice(1).map((p) => p.hp)).toEqual([0, 0]);
    expect(arrived.events.filter((e) => e.kind === "XP_GAINED")).toMatchObject([
      { amount: 25 },
    ]);
    expect(arrived.events.filter((e) => e.kind === "LEVEL_UP")).toMatchObject([
      { actorId: traveler.id, amount: 2 },
    ]);
    expect(arrived.enemies.map((e) => e.id)).toEqual(
      moonEnemies.map((e) => e.id),
    );
    expect(() => validateStage(arrived, prototype)).not.toThrow();
  });
  it.each(["hp", "maxHp", "player", "overlap"] as const)(
    "rechaza vida o posiciones inválidas al llegar al santuario (%s)",
    (scenario) => {
      const arrived = act(act(portal(), cross), cross);
      const [hero] = arrived.players;
      const [enemy] = arrived.enemies;
      expect(() => validateStage(arrived, prototype)).not.toThrow();
      if (scenario === "hp") enemy.hp = enemy.maxHp + 1;
      if (scenario === "maxHp") enemy.maxHp++;
      if (scenario === "player") hero.hp = hero.stats.maxHp + 1;
      if (scenario === "overlap")
        Object.assign(enemy, { x: hero.x, y: hero.y });
      expect(() => validateStage(arrived, prototype)).toThrow(
        expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
      );
    },
  );
  it("comienza directamente con percepción, estadísticas iniciales y seis posiciones propias", () => {
    let game = createGame("direct", "ABC234", prototype);
    enableSanctuary(game, prototype);
    expect(game).toMatchObject({
      stage: 2,
      status: "LOBBY",
      perceptionVersion: 1,
    });
    const party = [
      "warrior",
      "mage",
      "paladin",
      "archer",
      "druid",
      "bard",
    ] as const;
    for (const [slot, hero] of party.entries())
      game = addPlayer(game, "player-" + slot, hero, hero, prototype);
    const next = resolve(game, null, { type: "START" }, prototype, noDice);
    expect(next.players.map(({ x, y }) => ({ x, y }))).toEqual(
      moonSanctuary.spawns,
    );
    for (const p of next.players) {
      expect(p.hp).toBe(prototype.classes[p.classId].maxHp);
      expect(p.stats).toEqual(prototype.classes[p.classId]);
      expect(p.progress).toEqual({ xp: 0, talents: [] });
    }
    expectSanctuarySites(next);
    expect(next.enemies.map((e) => e.id)).toEqual(moonEnemies.map((e) => e.id));
    expect(next.enemies.every((e) => e.awareness)).toBe(true);
  });
  it("no se cruza sin pilares, con el rey vivo, lejos de la salida ni tras gastar la acción", () => {
    const game = portal();
    const locked = structuredClone(game);
    locked.interactables.find((i) => i.kind === "pillar")!.used = false;
    expect(() => act(locked, cross)).toThrow(
      expect.objectContaining({ code: "PILLARS_INACTIVE" }),
    );
    const alive = structuredClone(game);
    alive.enemies[0].hp = 1;
    expect(() => act(alive, cross)).toThrow(
      expect.objectContaining({ code: "BOSS_UNDEFEATED" }),
    );
    const far = structuredClone(game);
    far.players[0].x += 2;
    expect(() => act(far, cross)).toThrow(
      expect.objectContaining({ code: "OUT_OF_RANGE" }),
    );
    expect(() => act({ ...game, actionUsed: true }, cross)).toThrow(
      expect.objectContaining({ code: "ACTION_USED" }),
    );
    expect(game.players.every((p) => !p.crossed)).toBe(true);
  });
  it("cada viajero vivo cruza una vez y conserva sus objetos, recursos y experiencia al llegar", () => {
    const game = portal();
    const before = structuredClone(game);
    const waiting = act(game, cross);
    expect(game).toEqual(before);
    expect(waiting).toMatchObject({
      stage: 1,
      activePlayerId: "two",
      status: "ACTIVE",
    });
    expect(waiting.players[0]).toMatchObject({
      crossed: true,
      hp: game.players[0].hp,
    });
    expect(waiting.players[1].crossed).toBeUndefined();
    expect(() => resolve(waiting, "one", end, prototype, noDice)).toThrow();
    const next = act(structuredClone(waiting), cross);
    expect(next).toMatchObject({
      stage: 2,
      perceptionVersion: 1,
      status: "ACTIVE",
      map: { width: 43, height: 51 },
    });
    expect(next.players.map((p) => p.hp)).toEqual([
      game.players[0].hp + 4,
      game.players[1].hp + 2,
      0,
    ]);
    expect(next.players.every((p) => !p.crossed)).toBe(true);
    expect(next.players.slice(0, 2).map(({ x, y }) => ({ x, y }))).toEqual(
      moonSanctuary.spawns.slice(0, 2),
    );
    expect(next.items).toEqual(game.items);
    for (const [i, p] of next.players.entries()) {
      const previous = game.players[i];
      expect(p).toMatchObject({
        id: previous.id,
        resource: previous.resource,
        progress: previous.progress,
        equipment: previous.equipment,
        inventory: previous.inventory,
        potions: previous.potions,
      });
    }
    expect(next.enemies.map((e) => e.id)).toEqual(moonEnemies.map((e) => e.id));
    expectSanctuarySites(next);
    expect(next.actionUsed).toBe(false);
    expect(() => act(next, cross)).toThrow();
  });
  it("el que ya cruzó no alerta, no es blanco y no vuelve a entrar en el orden de turnos", () => {
    const game = portal();
    const [one, two] = game.players;
    two.x = one.x - 5;
    const guard = game.enemies[1];
    Object.assign(guard, {
      x: one.x + 1,
      y: one.y,
      awareness: { facing: "W" },
    });
    const waiting = act(game, cross);
    expect(waiting.activePlayerId).toBe(two.id);
    const after = act(waiting, end);
    expect(after.activePlayerId).toBe(two.id);
    expect(after.players[0].hp).toBe(one.hp);
    expect(
      after.events.some((e) => e.kind === "ENEMY" && e.targetId === one.id),
    ).toBe(false);
    expect(isStealth(after)).toBe(true);
  });
  it("si cae el último héroe del patio, los vivos que ya cruzaron llegan sin resucitarlo", () => {
    const waiting = act(portal(), cross);
    waiting.players[1].hp = 1;
    waiting.players[1].effects = [
      { kind: "poison", remaining: 1, sourceId: "goblin" },
    ];
    const next = act(waiting, end);
    expect(next).toMatchObject({
      stage: 2,
      status: "ACTIVE",
      activePlayerId: "one",
    });
    expect(next.players.map((p) => p.hp)).toEqual([
      waiting.players[0].hp + 4,
      0,
      0,
    ]);
  });
  it("sin etapa se mantiene el requisito de despejar todo el patio y la victoria original", () => {
    const game = portal();
    delete game.stage;
    expect(() => act(game, cross)).toThrow(
      expect.objectContaining({ code: "ENEMIES_REMAIN" }),
    );
    game.enemies[1].hp = 0;
    expect(act(game, cross).status).toBe("WON");
  });
});
