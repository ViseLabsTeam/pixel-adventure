import { expect, it, describe } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type ClassId,
  type Game,
  type Action,
} from "./index";
import { aimWindow, dodgeWindow, inGreen, resolveWheel } from "./combat-wheel";
import { dungeonTurnComplete } from "./index";

const step = (g: Game, action: Action, now = 1000) =>
  resolve(
    g,
    g.activePlayerId,
    action,
    prototype,
    (s) => (s === 1000 ? 1 : s === 20 ? 10 : 1),
    now,
  );
function fight(hero: ClassId = "warrior") {
  let g = createGame("duel", "ABC234", prototype);
  enableDungeon(g, prototype, 1);
  g = addPlayer(g, "a", "Ada", hero, prototype);
  g = addPlayer(g, "b", "Bea", "mage", prototype);
  g = step(g, { type: "START" });
  g.players[0].resource = prototype.resource.max;
  // El duelo compara siempre el mismo defensor, incluso si la IA busca un flanco.
  Object.assign(g.players[1], { x: 8, y: 6 });
  for (const enemy of g.enemies.slice(1)) enemy.hp = 0;
  Object.assign(g.enemies[0], { x: 2, y: 3, maxHp: 100, hp: 100 });
  return g;
}
describe("duelos cronometrados", () => {
  it("detecta el último movimiento sin saltar una acción disponible", () => {
    const g = fight();
    const hero = g.players[0];
    g.phase = "ACTION";
    g.enemies[0].x = 7;
    expect(dungeonTurnComplete(g, prototype)).toBe(false);
    g.items = {};
    hero.potions.fill(null);
    hero.inventory.fill(null);
    hero.equipment = {
      helmet: null,
      chest: null,
      weapon: null,
      boots: null,
      gloves: null,
      pants: null,
    };
    expect(dungeonTurnComplete(g, prototype)).toBe(true);
    g.enemies[0].x = 2;
    expect(dungeonTurnComplete(g, prototype)).toBe(false);
    g.actionUsed = true;
    expect(dungeonTurnComplete(g, prototype)).toBe(true);
  });
  it.each(["final-boss", "selene", "varkhul"])(
    "el golpe fuerte de %s solo se activa a mitad de vida",
    (id) => {
      const g = fight();
      g.dungeon!.room = 3;
      g.activePlayerId = "b";
      const boss = g.enemies[0];
      Object.assign(boss, { id, archetypeId: id, hp: 51 });
      const normal = step(g, { type: "END_TURN" });
      expect(normal.wheel).toMatchObject({
        kind: "dodge",
        ability: "basic",
        periodMs: 810,
      });
      boss.hp = 50;
      const strong = step(g, { type: "END_TURN" });
      expect(strong.wheel).toMatchObject({
        kind: "dodge",
        ability: "ultimate",
      });
      expect(strong.wheel!.chance).toBeLessThanOrEqual(normal.wheel!.chance);
      const fail = (game: Game) =>
        step(game, { type: "STOP_WHEEL" }, game.wheel!.endsAt).events.find(
          (e) => e.kind === "ENEMY",
        )!;
      const hit = fail(strong);
      expect(hit.ability).toBe("ultimate");
      expect(hit.amount).toBeGreaterThanOrEqual(6);
      expect(hit.amount).toBeGreaterThan(fail(normal).amount!);
      const dodge = step(
        strong,
        { type: "STOP_WHEEL" },
        strong.wheel!.startsAt,
      );
      expect(dodge.events.find((e) => e.kind === "MISS")).toMatchObject({
        outcome: "dodge",
        ability: "ultimate",
      });
      expect(dodge.round).toBe(g.round + 1);
      expect(dodge.players[0].battleStats?.dodges).toBe(1);
    },
  );
  it.each(["warrior", "druid", "bard", "archer", "paladin"] as const)(
    "resuelve la ulti de %s con una sola ruleta",
    (hero) => {
      const g = fight(hero);
      const attack = step(
        g,
        hero === "paladin"
          ? { type: "CAST_PALADIN", ability: "ultimate" }
          : { type: "ATTACK", ability: "ultimate", targetId: g.enemies[0].id },
      );
      expect(attack.wheel?.kind).toBe("attack");
      const result = step(
        attack,
        { type: "STOP_WHEEL" },
        attack.wheel!.startsAt,
      );
      expect(result.events.filter((e) => e.kind === "ATTACK_D6")).toMatchObject(
        [{ dice: [10, 1], ability: "ultimate" }],
      );
      expect(result.enemies[0].hp).toBeLessThan(100);
      expect(result.pendingAttack).toBeFalsy();
      expect(result.wheel).toBeUndefined();
    },
  );
  it.each([
    [1, 1100],
    [2, 960],
    [3, 880],
  ] as const)(
    "acelera el esquive y achica el margen junto al rival en la sala %s",
    (room, periodMs) => {
      const g = fight();
      g.activePlayerId = "b";
      g.dungeon!.room = room;
      Object.assign(g.enemies[0], { x: 3, y: 3, movement: 0, range: 2 });
      const far = step(g, { type: "END_TURN" }).wheel!;
      expect(far).toMatchObject({ kind: "dodge", periodMs, counterChance: 0 });
      g.enemies[0].x = 2;
      const close = step(g, { type: "END_TURN" });
      expect(close.wheel).toMatchObject({
        kind: "dodge",
        periodMs: periodMs - 70,
        chance: far.chance - 5,
        counterChance: Math.round((far.chance - 5) / 3),
      });
      expect(close.wheel!.chance).toBeGreaterThanOrEqual(6);
      const old = structuredClone(close);
      delete old.wheel!.counterChance;
      Object.assign(old.wheel!, {
        periodMs: [1900, 1500, 1150][room - 1],
        chance: 25,
      });
      expect(step(old, { type: "STOP_WHEEL" }, old.wheel!.startsAt).round).toBe(
        2,
      );
      close.wheel!.chance++;
      expect(() =>
        step(close, { type: "STOP_WHEEL" }, close.wheel!.startsAt),
      ).toThrow();
    },
  );
  it("acota ambas franjas y reserva un margen menor para la defensa", () => {
    const game = fight();
    const hero = game.players[0],
      foe = game.enemies[0];
    for (const [stat, aim, dodge] of [
      [-50, 10, 6],
      [50, 38, 18],
    ]) {
      const stats = {
        ...hero.stats,
        accuracy: stat,
        dodge: stat,
        agility: stat,
      };
      expect(aimWindow(hero, stats, foe, false)).toBe(aim);
      expect(dodgeWindow(hero, stats, foe, false)).toBe(dodge);
    }
    const stats = { ...hero.stats, accuracy: 8, dodge: 6, agility: 6 };
    expect(aimWindow(hero, stats, foe, false)).toBe(29);
    expect(dodgeWindow(hero, stats, foe, false)).toBe(11);
    expect(dodgeWindow(hero, stats, foe, true)).toBe(7);
  });
  it.each([
    [1, 1400],
    [2, 1100],
    [3, 900],
  ] as const)(
    "en sala %i el ataque gira cada %i ms, sin azul",
    (room, periodMs) => {
      const g = fight();
      g.dungeon!.room = room;
      const wheel = step(g, {
        type: "ATTACK",
        targetId: g.enemies[0].id,
      }).wheel!;
      expect(wheel.periodMs).toBe(periodMs);
      expect(wheel.counterChance).toBeUndefined();
      expect(
        resolveWheel(
          wheel,
          wheel.startsAt + Math.round((periodMs * wheel.chance) / 200),
        ),
      ).toBe("green");
    },
  );
  it("mantiene las dos generaciones anteriores con su velocidad y sin azul", () => {
    const g = fight();
    const attack = step(g, { type: "ATTACK", targetId: g.enemies[0].id });
    Object.assign(attack.wheel!, { periodMs: 1900, chance: 36 });
    const hit = step(
      attack,
      { type: "STOP_WHEEL" },
      attack.wheel!.startsAt + 460,
    );
    expect(hit.enemies[0].hp).toBeLessThan(g.enemies[0].hp);
    g.activePlayerId = "b";
    const old = step(g, { type: "END_TURN" });
    delete old.wheel!.counterChance;
    Object.assign(old.wheel!, { periodMs: 1350, chance: 12 });
    const defended = step(
      old,
      { type: "STOP_WHEEL" },
      old.wheel!.startsAt + 81,
    );
    expect(defended.players[0].battleStats?.dodges).toBe(1);
    expect(defended.events.some((e) => e.kind === "COUNTER")).toBe(false);
  });
  it("solo el centro azul permite responder, una vez por fase enemiga", () => {
    const g = fight();
    Object.assign(g.enemies[1], {
      x: 1,
      y: 2,
      hp: 100,
      maxHp: 100,
      movement: 0,
    });
    g.activePlayerId = "b";
    const first = step(g, { type: "END_TURN" });
    const stopAt = (game: Game, center: boolean) => {
      const w = game.wheel!;
      return step(
        game,
        { type: "STOP_WHEEL" },
        w.startsAt + (center ? Math.round((w.periodMs * w.chance) / 200) : 0),
      );
    };
    const responses = (game: Game) =>
      game.events.filter((e) => e.kind === "COUNTER");
    expect(first.wheel).toMatchObject({
      playerId: "a",
      chance: 8,
      counterChance: 3,
    });
    const green = stopAt(first, false);
    expect(green.players[0].battleStats?.dodges).toBe(1);
    expect(responses(green)).toHaveLength(0);
    expect(green.wheel).toMatchObject({ playerId: "a", counterChance: 3 });
    expect(responses(stopAt(green, true))).toMatchObject([
      { actorId: "a", targetId: g.enemies[1].id },
    ]);
    const blue = stopAt(first, true);
    expect(blue.players[0].battleStats?.dodges).toBe(1);
    expect(responses(blue)).toMatchObject([
      { actorId: "a", targetId: g.enemies[0].id },
    ]);
    expect(blue.wheel).toMatchObject({ playerId: "a", counterChance: 0 });
    const end = stopAt(blue, true);
    expect(end.players[0].battleStats?.dodges).toBe(2);
    expect(responses(end)).toHaveLength(1);
    expect(end.round).toBe(2);
  });
  it("distingue ambos bordes del azul, la vuelta entera y el fotograma visible", () => {
    const g = fight();
    g.activePlayerId = "b";
    const w = {
      ...step(g, { type: "END_TURN" }).wheel!,
      periodMs: 1000,
      chance: 11,
      counterChance: 4,
    };
    // La zona azul va desde 3,5% inclusive hasta 7,5% exclusivo.
    for (const [ms, result] of [
      [0, "green"],
      [34, "green"],
      [35, "blue"],
      [74, "blue"],
      [75, "green"],
      [109, "green"],
      [110, "miss"],
      [1035, "blue"],
    ] as const) {
      expect(resolveWheel(w, w.startsAt + ms)).toBe(result);
      expect(inGreen(w, w.startsAt + ms)).toBe(result !== "miss");
    }
    expect(resolveWheel(w, w.startsAt + 90, 55)).toBe("blue");
    expect(resolveWheel(w, w.startsAt + 500, 55)).toBe("miss");
    expect(resolveWheel(w, w.endsAt, 55)).toBe("miss");
  });
  it("fija los límites de la franja y rechaza los toques tempranos o vencidos", () => {
    const g = fight();
    g.dungeon!.room = 2;
    const w = step(g, { type: "ATTACK", targetId: g.enemies[0].id }).wheel!;
    expect(w.periodMs).toBe(1100);
    expect(() => inGreen(w, w.startsAt - 1)).toThrow();
    const edge = w.startsAt + w.chance * 11;
    expect(inGreen(w, edge - 1)).toBe(true);
    expect(inGreen(w, edge)).toBe(false);
    expect(inGreen(w, edge + 60, edge - 1 - w.startsAt)).toBe(true);
    expect(inGreen(w, edge + 301, 0)).toBe(false);
    expect(inGreen(w, w.startsAt + 100, 1200)).toBe(
      inGreen(w, w.startsAt + 320),
    );
    expect(() => inGreen(w, w.startsAt - 1, 0)).toThrow();
    expect(inGreen(w, w.endsAt, 0)).toBe(false);
    expect(inGreen(w, w.endsAt)).toBe(false);
  });
});
