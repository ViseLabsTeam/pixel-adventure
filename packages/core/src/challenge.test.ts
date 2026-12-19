import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateStage,
  type Action,
  type Game,
} from "./index";
import { dungeonAttackBonus, type Challenge } from "./dungeon";
import { applyEffect } from "./status-effects";

const party = [
  "mage",
  "warrior",
  "bard",
  "druid",
  "archer",
  "paladin",
] as const;
const dice = (sides: number) => (sides === 20 ? 20 : 1);

function lobby(challenge: Challenge, count = 2, stage: 1 | 2 = 1) {
  let g = createGame("challenge", "ABC234", prototype);
  enableDungeon(g, prototype, stage, challenge);
  for (const cls of party.slice(0, count))
    g = addPlayer(g, cls, cls, cls, prototype);
  return g;
}
function act(g: Game, action: Action, actor = g.activePlayerId, now = 1000) {
  return resolve(g, actor, action, prototype, dice, now);
}
const begin = (challenge: Challenge, count = 2, stage: 1 | 2 = 1) =>
  act(lobby(challenge, count, stage), { type: "START" }, null);
const end = (g: Game) => act(g, { type: "END_TURN" });

function lastHit(game: Game) {
  const target = game.enemies[0];
  Object.assign(target, { x: 2, y: 3, hp: 1 });
  for (const e of game.enemies.slice(1)) e.hp = 0;
  const g = act(game, { type: "ATTACK", targetId: target.id });
  return act(g, { type: "STOP_WHEEL" }, g.activePlayerId, g.wheel!.startsAt);
}
function advance(game: Game) {
  let next = lastHit(game);
  expect(next.dungeon?.treasure).toBe(true);
  for (const p of next.players) {
    if (!p.inventory.includes(null))
      next = act(next, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
    next = act(next, { type: "OPEN_TREASURE", potion: null }, p.id);
    next = act(next, { type: "READY_ROOM" }, p.id);
  }
  validateStage(next, prototype);
  return next;
}

describe("dificultad y tamaño del grupo", () => {
  it("suma el bono del desafío al mismo ataque directo tras fallar la esquiva", () => {
    function hit(mode: Challenge) {
      const g = begin(mode);
      Object.assign(g.enemies[0], { x: 2, y: 3 });
      Object.assign(g.players[1], { x: 0, y: 1 });
      const pending = end(end(g));
      const resolved = act(
        pending,
        { type: "STOP_WHEEL" },
        "mage",
        pending.wheel!.endsAt,
      );
      const event = resolved.events.find((e) => e.kind === "ENEMY");
      expect(event).toMatchObject({
        actorId: g.enemies[0].id,
        targetId: "mage",
        dice: [20, 1],
      });
      return event!.amount!;
    }
    const normal = hit("normal");
    expect(hit("dificil")).toBe(normal);
    expect(hit("descabellado")).toBe(normal + 3);
    expect(hit("hardcore")).toBe(normal + 3);
    expect(hit("tontin")).toBe(normal + 5);
  });
  it.each([2, 3, 4, 5, 6])(
    "con %i héroes no adelanta los refuerzos ni modifica el ajuste del grupo",
    (count) => {
      const base = begin("normal", count);
      const waiting = lobby("tontin", count);
      expect(waiting.enemies).toEqual(lobby("normal", count).enemies);
      validateStage(waiting, prototype);
      const extreme = act(waiting, { type: "START" }, null);
      expect(extreme.dungeon?.difficulty).toEqual(base.dungeon?.difficulty);
      expect(extreme.enemies[0].maxHp).toBe(
        Math.round(base.enemies[0].maxHp * 1.5),
      );
      expect(dungeonAttackBonus(extreme, extreme.enemies[0])).toBe(
        dungeonAttackBonus(base, base.enemies[0]) + 5,
      );
    },
  );

  it.each([2, 6])(
    "mantiene las cinco elecciones en las nueve salas con %i héroes",
    { timeout: 20000 },
    (count) => {
      const modes = [
        "normal",
        "dificil",
        "descabellado",
        "hardcore",
        "tontin",
      ] as const;
      let games = modes.map((mode) => begin(mode, count));
      for (const size of [2, 3, 4, 2, 3, 1, 2, 3, 1]) {
        const [normal, hard, absurd, hardcore] = games;
        expect(hardcore.enemies).toEqual(absurd.enemies);
        expect(hard.enemies.slice(0, size)).toEqual(normal.enemies);
        for (const [index, g] of games.entries()) {
          const mode = modes[index];
          const extra = mode === "normal" ? 0 : mode === "tontin" ? 2 : 1;
          const multiplier = mode === "tontin" ? 1.5 : index >= 2 ? 1.25 : 1;
          const bonus = mode === "tontin" ? 5 : index >= 2 ? 3 : 0;
          expect(g.dungeon?.challenge ?? "normal").toBe(mode);
          expect(g.enemies).toHaveLength(size + extra);
          expect(new Set(g.enemies.map((e) => e.id)).size).toBe(
            g.enemies.length,
          );
          for (const e of g.enemies) {
            const base = normal.enemies.find((other) => other.id === e.id);
            if (base) expect(e.maxHp).toBe(Math.round(base.maxHp * multiplier));
            expect(e.hp).toBe(e.maxHp);
            expect(dungeonAttackBonus(g, e)).toBe(
              dungeonAttackBonus(normal, e) + bonus,
            );
          }
          validateStage(g, prototype);
        }
        games = games.map(advance);
      }
      expect(games.every((g) => g.status === "WON")).toBe(true);
    },
  );
});

function lost(game: Game) {
  expect(game.status).toBe("LOST");
  expect(game.activePlayerId).toBeNull();
  expect(game.players[0].hp).toBe(0);
  expect(game.players[1].hp).toBeGreaterThan(0);
  expect(game.dungeon?.treasure).toBe(false);
  expect(game.dungeon?.ready).toEqual([]);
  expect(game.wheel).toBeUndefined();
  expect(game.enemySequence).toBeUndefined();
  expect(game.pendingAttack).toBeFalsy();
  expect(game.events.filter((e) => e.kind === "LOST")).toHaveLength(1);
  validateStage(game, prototype);
  expect(() =>
    act(game, { type: "REVIVE", targetId: "mage" }, "warrior"),
  ).toThrow();
  expect(() => act(game, { type: "READY_ROOM" }, "warrior")).toThrow();
}

describe("primera baja en muerte súbita", () => {
  it.each(["hardcore", "tontin"] as const)(
    "detiene %s al envenenarse, pisar una marca o perder el primer esquive",
    (mode) => {
      const poison = begin(mode);
      poison.players[0].hp = 1;
      applyEffect(poison.players[0], "poison", poison.enemies[0].id);
      lost(end(poison));
      const group = begin(mode);
      Object.assign(group.players[1], { x: 0, y: 1 });
      Object.assign(group.enemies[0], { x: 2, y: 3 });
      Object.assign(group.enemies[1], { x: 1, y: 1 });
      group.players[0].hp = 1;
      const marked = end(end(group));
      lost(marked);
      expect(marked.events.some((e) => e.kind === "HAZARD")).toBe(true);
      group.players[0].hp = 3;
      const pending = end(end(group));
      expect(pending.wheel).toMatchObject({
        kind: "dodge",
        playerId: "mage",
        enemyId: group.enemies[0].id,
      });
      const failed = act(
        pending,
        { type: "STOP_WHEEL" },
        "mage",
        pending.wheel!.endsAt,
      );
      lost(failed);
      expect(failed.events.filter((e) => e.kind === "ENEMY")).toHaveLength(1);
    },
  );
  it("prioriza la derrota sobre el tesoro si la maga y el último guardián mueren por reflejo", () => {
    const g = advance(begin("hardcore", 2, 2));
    expect(g.enemies[0].archetypeId).toBe("crystal-guardian");
    g.players[0].hp = 1;
    const result = lastHit(g);
    expect(result.enemies.every((e) => e.hp === 0)).toBe(true);
    lost(result);
    expect(result.roadStop).toBeUndefined();
  });
  it.each(["normal", "dificil", "descabellado"] as const)(
    "permite auxiliar a un caído en %s",
    (mode) => {
      const g = begin(mode);
      Object.assign(g.players[1], { x: 1, y: 2 });
      g.players[0].hp = 1;
      applyEffect(g.players[0], "poison", g.enemies[0].id);
      const fallen = end(g);
      expect(fallen.status).toBe("ACTIVE");
      expect(fallen.players[0].hp).toBe(0);
      const rescued = act(fallen, { type: "REVIVE", targetId: "mage" });
      expect(rescued.players[0].hp).toBeGreaterThan(0);
      Object.assign(fallen.players[1], { x: 2, y: 4 });
      const next = advance(fallen);
      expect(next.dungeon?.room).toBe(2);
      expect(next.players[0].hp).toBe(next.players[0].stats.maxHp);
    },
  );
});
