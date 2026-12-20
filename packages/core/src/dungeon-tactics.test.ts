import { describe, expect, it, vi } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  dangerTiles,
  enableDungeon,
  resolve,
  type Game,
} from "./index";
import { tacticalDamage } from "./dungeon-tactics";
import { applyEffect } from "./status-effects";

function start() {
  let g = createGame("expedition", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g = addPlayer(g, "war", "Sol", "warrior", prototype);
  g = addPlayer(g, "mag", "Luz", "mage", prototype);
  g = resolve(g, null, { type: "START" }, prototype, () => 1);
  for (const enemy of g.enemies.slice(1)) enemy.hp = 0;
  g.activePlayerId = "mag";
  return g;
}
const end = (g: Game, dice = (s: number) => s) =>
  resolve(g, g.activePlayerId, { type: "END_TURN" }, prototype, dice);

describe("ataques anunciados por las salas", () => {
  it.each([
    ["final-boss", 3, 2, "root"],
    ["selene", 2, 3, "poison"],
    ["varkhul", 3, 2, "resource"],
  ] as const)(
    "resuelve las mismas casillas para %s al cruzar la mitad",
    (id, x, y, effect) => {
      const g = start();
      g.round = 2;
      g.dungeon!.room = 3;
      const boss = g.enemies[0];
      Object.assign(boss, {
        id,
        archetypeId: id,
        x: 4,
        y: 3,
        maxHp: 100,
        hp: 51,
        movement: 0,
      });
      const actor = g.players[0];
      Object.assign(actor, { x, y, resource: 25 });
      const before = structuredClone(g);
      const tiles = dangerTiles(g);
      expect(g).toEqual(before);
      expect(tiles).toContainEqual({ x, y });
      expect(tiles).not.toContainEqual({ x: 4, y: 3 });
      const first = end(g);
      expect(first.players[0].hp).toBe(actor.hp - 4);
      expect(first.events.some((e) => e.kind === "BOSS_POWER")).toBe(false);
      boss.hp = 50;
      expect(dangerTiles(g)).toEqual(tiles);
      const next = end(g);
      const hit = next.players[0];
      expect(hit.hp).toBe(actor.hp - 5);
      expect(hit.battleStats?.damageTaken).toBe(5);
      expect(next.events.find((e) => e.kind === "BOSS_POWER")).toMatchObject({
        actorId: id,
        targetId: actor.id,
      });
      if (effect === "resource") expect(hit.resource).toBe(0);
      else
        expect(hit.effects?.[0]).toMatchObject({ kind: effect, sourceId: id });
    },
  );

  it("excluye paredes, celdas fuera del tablero, enemigos muertos o aturdidos y salas cerradas", () => {
    const g = start();
    const e = g.enemies[0];
    Object.assign(e, { x: 0, y: 0, range: 1 });
    g.map.walls.push({ x: 0, y: 1 });
    expect(dangerTiles(g)).toEqual([{ x: 1, y: 0 }]);
    applyEffect(e, "stun", "mag");
    expect(dangerTiles(g)).toEqual([]);
    delete e.effects;
    g.dungeon!.treasure = true;
    expect(dangerTiles(g)).toEqual([]);
    delete g.dungeon;
    expect(dangerTiles(g)).toEqual([]);
  });

  it("superponer marcas no duplica daño y una derrota cancela los ataques normales", () => {
    const g = start();
    Object.assign(g.enemies[0], { x: 2, y: 3, range: 1 });
    Object.assign(g.enemies[1], { x: 1, y: 4, range: 1, hp: 1 });
    g.players[0].hp = 1;
    g.players[1].hp = 0;
    g.activePlayerId = "war";
    const dice = vi.fn(() => 1);
    expect(dangerTiles(g).filter((p) => p.x === 1 && p.y === 3)).toHaveLength(
      1,
    );
    const after = end(g, dice);
    expect(after.status).toBe("LOST");
    expect(after.events.filter((e) => e.kind === "HAZARD")).toHaveLength(1);
    expect(dice).not.toHaveBeenCalled();
    expect(dangerTiles(after)).toEqual([]);
  });

  it("permite evitar una marca moviéndose y conserva el estado si el paso es inválido", () => {
    const g = start();
    Object.assign(g.enemies[0], { x: 3, y: 4, movement: 0, range: 1 });
    expect(dangerTiles(g)).toContainEqual({ x: 2, y: 4 });
    g.movementLeft = 1;
    const original = structuredClone(g);
    expect(() =>
      resolve(
        g,
        "mag",
        { type: "MOVE_STEP", direction: "RIGHT" },
        prototype,
        () => 1,
      ),
    ).toThrow();
    expect(g).toEqual(original);
    const moved = resolve(
      g,
      "mag",
      { type: "MOVE_STEP", direction: "DOWN" },
      prototype,
      () => 1,
    );
    expect(end(moved).events.some((e) => e.kind === "HAZARD")).toBe(false);
  });
});

describe("acciones tácticas", () => {
  it("la primera entrada en guardia activa una oportunidad y el bloqueo de armadura queda registrado", () => {
    const g = start();
    Object.assign(g.players[1], { x: 0, y: 0 });
    Object.assign(g.enemies[0], { x: 3, y: 3, range: 1, movement: 1 });
    Object.assign(g.enemies[1], { x: 1, y: 5, range: 1, movement: 1, hp: 4 });
    g.players[0].stats.defense = 10;
    const after = end(g, () => 1);
    const hits = after.events.filter((e) => e.kind === "OPPORTUNITY");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      actorId: "war",
      targetId: g.enemies[0].id,
      amount: 3,
    });
    expect(after.events.find((e) => e.kind === "BLOCK")).toMatchObject({
      actorId: g.enemies[0].id,
      targetId: "war",
    });
    expect(after.players[0].battleStats?.damageDealt).toBe(3);
    expect(after.enemies[1]).toMatchObject({ x: 1, y: 4, hp: 4 });
  });
  it("la oportunidad puede cerrar una sala antes de que ataque el enemigo", () => {
    const g = start();
    Object.assign(g.enemies[0], { x: 3, y: 3, hp: 1, movement: 1, range: 1 });
    const dice = vi.fn(() => 1);
    const after = end(g, dice);
    expect(after.players[0].battleStats).toMatchObject({
      kills: 1,
      damageDealt: 1,
    });
    expect(after.dungeon?.treasure).toBe(true);
    // El D6 se reserva para sortear la parada tras la victoria.
    expect(dice.mock.calls).toEqual([[6]]);
    expect(after.events.some((e) => e.kind === "ENEMY")).toBe(false);
  });
  it("aplica el flanqueo y la cooperación al daño real del D6", () => {
    const g = start();
    const enemy = g.enemies[0];
    Object.assign(enemy, { x: 2, y: 3, hp: 40 });
    g.activePlayerId = "war";
    const hit = (game: Game) => {
      const pending = resolve(
        game,
        "war",
        { type: "ATTACK", targetId: enemy.id },
        prototype,
        () => 14,
      );
      return resolve(
        pending,
        "war",
        { type: "ROLL_ATTACK_D6" },
        prototype,
        () => 1,
      );
    };
    const solo = hit(g);
    Object.assign(g.players[1], { x: 3, y: 3 });
    applyEffect(enemy, "freeze", "mag");
    const joint = hit(g);
    expect(joint.enemies[0].hp).toBe(solo.enemies[0].hp - 5);
    expect(joint.events.find((e) => e.kind === "TACTICS")?.text).toContain(
      "Sinergia",
    );
    expect(tacticalDamage(g, g.players[1], enemy, "basic")).toBe(3);
    delete g.dungeon;
    expect(tacticalDamage(g, g.players[0], enemy, "basic")).toBe(0);
  });
  it.each([
    ["varkhul", -3, 3, 0],
    ["cursed-willow", 3, -3, 0],
    ["moon-specter", 3, -3, -3],
    ["iron-warden", 0, 0, 3],
  ] as const)(
    "calcula las afinidades de %s sin alterar la tirada",
    (id, fire, ice, bolt) => {
      const g = start();
      const e = g.enemies[0];
      e.archetypeId = id;
      const [warrior, mage] = g.players;
      expect(tacticalDamage(g, mage, e, "basic")).toBe(fire);
      expect(tacticalDamage(g, mage, e, "special")).toBe(ice);
      expect(tacticalDamage(g, mage, e, "ultimate")).toBe(bolt);
      expect(tacticalDamage(g, warrior, e, "ultimate")).toBe(fire);
      expect(tacticalDamage(g, warrior, e, "basic")).toBe(0);
    },
  );
});
