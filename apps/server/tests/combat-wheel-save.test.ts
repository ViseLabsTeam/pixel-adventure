import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { classes } from "@umbral/content";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  attackPreview,
  createGame,
  enableDungeon,
  resolve,
  type Game,
} from "@umbral/core";
import { commandSchema, gameViewSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

const now = 100_000;
const stop = { type: "STOP_WHEEL" } as const;
const dice = (sides: number) => (sides === 1000 ? 501 : sides);

function encounter(
  classId: "archer" | "druid" | "bard" = "bard",
  distance = 1,
) {
  let game = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(game, prototype, 1);
  game = addPlayer(game, randomUUID(), "Ada", classId, prototype);
  game = addPlayer(game, randomUUID(), "Bea", "mage", prototype);
  game = resolve(game, null, { type: "START" }, prototype, () => 1, now);
  const [hero, ally] = game.players;
  hero.resource = prototype.resource.max;
  Object.assign(ally, { x: 0, y: 1 });
  const target = game.enemies[0];
  const occupied = game.enemies.find(
    (e) => e.x === hero.x + distance && e.y === hero.y,
  );
  if (occupied) Object.assign(occupied, { x: target.x, y: target.y });
  Object.assign(target, { x: hero.x + distance, y: hero.y });
  return game;
}

function reload(game: Game) {
  return validateSave(JSON.parse(JSON.stringify(game)));
}

function view(game: Game, playerId: string | null) {
  const projected = projectView(
    game,
    {
      campaignId: game.id,
      playerId,
      role: playerId ? "PLAYER" : "DISPLAY",
      tokenHash: "test",
    },
    game.players.map((p) => p.id),
    null,
  );
  expect(projected).not.toHaveProperty("enemySequence");
  return gameViewSchema.parse(projected);
}

function aim(game: Game, ability: "basic" | "special" = "basic") {
  return resolve(
    game,
    game.players[0].id,
    {
      type: "ATTACK",
      targetId: game.enemies[0].id,
      ability,
    },
    prototype,
    dice,
    now,
  );
}

function press(game: Game, time: number, id = game.players[0].id) {
  return resolve(game, id, stop, prototype, dice, time);
}

describe("alcance por clase", () => {
  it("solo la arquera alcanza tres casillas en todos los niveles y en el control", () => {
    for (const [id, levels] of Object.entries(prototype.progression.levels)) {
      const range = classes[id as keyof typeof classes].range;
      expect(range === 3).toBe(id === "archer");
      expect(levels.every((stats) => stats.range === range)).toBe(true);
    }
    const game = encounter("archer", 3);
    expect(view(game, game.players[0].id).players[0].stats.range).toBe(3);
    for (const ability of ["basic", "special"] as const)
      expect(aim(game, ability).wheel?.ability).toBe(ability);
  });

  it.each(["druid", "bard"] as const)(
    "limita los ataques de %s sin perder una ulti antigua a tres casillas",
    (classId) => {
      const game = encounter(classId, 3);
      // El guardado de la ulti antigua solo tenía los dos blancos originales.
      delete game.dungeon!.formation;
      delete game.dungeon!.encounterSeed;
      game.enemies = game.enemies.slice(0, 2);
      const hero = game.players[0],
        target = game.enemies[0];
      hero.stats.range = 3;
      const updated = reload(game);
      expect(view(updated, hero.id).players[0].stats.range).toBe(2);
      for (const ability of ["basic", "special"] as const) {
        expect(() => aim(updated, ability)).toThrow(
          expect.objectContaining({ code: "OUT_OF_RANGE" }),
        );
        expect(aim(encounter(classId, 2), ability).wheel?.ability).toBe(
          ability,
        );
      }
      game.actionUsed = true;
      game.phase = "ACTION";
      game.pendingAttack = {
        actorId: hero.id,
        targetId: target.id,
        targetIds: [target.id],
        ability: "ultimate",
        path: [{ x: target.x, y: target.y }],
        d20: 13,
      };
      const pending = reload(game);
      const finished = reload(
        resolve(
          pending,
          hero.id,
          { type: "ROLL_ATTACK_D6" },
          prototype,
          () => 2,
          now,
        ),
      );
      expect(finished.players[0].stats.range).toBe(2);
      expect(finished.pendingAttack).toBeNull();
      expect(finished.events.filter((e) => e.kind === "ATTACK")).toMatchObject([
        { dice: [13, 2], targetId: target.id },
      ]);
    },
  );
});

describe("ruleta de combate", () => {
  it("recupera una sola ventana en mesa y control, sin aplicar el ataque antes de detenerla", () => {
    const game = encounter();
    const [hero, ally] = game.players;
    const waiting = reload(aim(game, "special"));
    const wheel = waiting.wheel!;
    expect(wheel).toMatchObject({
      kind: "attack",
      playerId: hero.id,
      enemyId: game.enemies[0].id,
      chance: attackPreview(game, hero, game.enemies[0]).chance,
      offset: 500,
    });
    expect(wheel.chance).toBeLessThan(50);
    for (const id of [hero.id, null])
      expect(view(waiting, id).wheel).toEqual(wheel);
    expect(waiting.enemies).toEqual(game.enemies);
    expect(waiting.players[0].resource).toBe(hero.resource);
    expect(() => press(waiting, wheel.startsAt - 1)).toThrow(
      expect.objectContaining({ code: "WHEEL_EARLY" }),
    );
    const green = wheel.startsAt + wheel.periodMs / 2;
    expect(() => press(waiting, green, ally.id)).toThrow();
    for (const type of ["END_TURN", "ROLL_MOVEMENT", "ROLL_ATTACK_D6"] as const)
      expect(() =>
        resolve(waiting, hero.id, { type }, prototype, dice, green),
      ).toThrow();
    expect(() => aim(waiting)).toThrow();
    const hit = reload(press(waiting, green));
    expect(hit.wheel).toBeUndefined();
    expect(hit.pendingAttack).toBeFalsy();
    expect(hit.actionUsed).toBe(true);
    expect(hit.players[0].resource).toBe(
      hero.resource - prototype.resource.specialCost,
    );
    expect(hit.events.filter((e) => e.kind === "ATTACK")).toMatchObject([
      { dice: [20, 6], targetId: wheel.enemyId },
    ]);
    expect(() => press(hit, green)).toThrow();
  });

  it("consume el especial al fallar o dejar vencer la ventana", () => {
    const game = encounter();
    const waiting = reload(aim(game, "special"));
    const wheel = waiting.wheel!;
    for (const time of [wheel.startsAt, wheel.endsAt]) {
      const miss = reload(press(waiting, time));
      expect(miss.wheel).toBeUndefined();
      expect(miss.actionUsed).toBe(true);
      expect(miss.players[0].resource).toBe(
        game.players[0].resource - prototype.resource.specialCost,
      );
      expect(miss.enemies[0].hp).toBe(game.enemies[0].hp);
      expect(miss.events.some((e) => e.kind === "ATTACK_MISS_ROLL")).toBe(true);
    }
  });

  it("reanuda una defensa por viajero sin repetir la acción del enemigo anterior", () => {
    const game = encounter();
    const [hero, ally] = game.players;
    const [first, second] = game.enemies;
    for (const extra of game.enemies.slice(2)) extra.hp = 0;
    Object.assign(ally, { x: 8, y: 5 });
    Object.assign(second, { x: 7, y: 5 });
    const end = { type: "END_TURN" } as const;
    const next = resolve(game, hero.id, end, prototype, dice, now);
    const defense = reload(
      resolve(next, ally.id, end, prototype, dice, now + 1),
    );
    const wheel = defense.wheel!;
    expect(wheel).toMatchObject({
      kind: "dodge",
      playerId: hero.id,
      enemyId: first.id,
    });
    expect(view(defense, null).wheel).toEqual(view(defense, hero.id).wheel);
    expect(view(defense, hero.id).wheel?.counterChance).toBe(
      Math.round(wheel.chance / 3),
    );
    for (const counterChance of [undefined, 0, 1.5, -1, 8, 9]) {
      expect(() =>
        reload({ ...defense, wheel: { ...wheel, counterChance } }),
      ).toThrow(expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }));
    }
    expect(() =>
      reload({
        ...defense,
        enemySequence: { ...defense.enemySequence!, counters: [hero.id] },
      }),
    ).toThrow(expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }));
    // La marca se resuelve antes del ataque directo, una única vez.
    expect(defense.players[0].hp).toBe(hero.hp - 2);
    expect(() => reload({ ...defense, enemySequence: undefined })).toThrow();
    expect(() => reload({ ...defense, wheel: undefined })).toThrow();
    const green = wheel.startsAt + wheel.periodMs / 2;
    expect(() => press(defense, green, ally.id)).toThrow();
    const resumed = reload(press(defense, green));
    expect(resumed.events.some((e) => e.kind === "COUNTER")).toBe(false);
    expect(resumed.players[0].hp).toBe(defense.players[0].hp);
    expect(resumed.wheel).toMatchObject({
      kind: "dodge",
      playerId: ally.id,
      enemyId: second.id,
    });
    const finished = reload(press(resumed, resumed.wheel!.endsAt, ally.id));
    expect(finished.wheel).toBeUndefined();
    expect(finished.enemySequence).toBeUndefined();
    expect(finished.round).toBe(game.round + 1);
    expect(finished.activePlayerId).toBe(hero.id);
    expect(finished.actionUsed).toBe(false);
    expect(finished.players[1].hp).toBeLessThan(ally.hp);
    expect(
      finished.events.filter((e) => e.kind === "MISS" || e.kind === "ENEMY"),
    ).toMatchObject([
      { kind: "MISS", actorId: first.id, targetId: hero.id, outcome: "dodge" },
      { kind: "ENEMY", actorId: second.id, targetId: ally.id },
    ]);
  });

  it("mantiene el centro azul al pausar y restaurar sin repetir el contraataque", () => {
    const game = encounter();
    const [hero, ally] = game.players;
    Object.assign(ally, { x: 8, y: 5 });
    Object.assign(game.enemies[1], { x: 7, y: 5 });
    const end = { type: "END_TURN" } as const;
    const next = resolve(game, hero.id, end, prototype, dice, now);
    const defense = reload(
      resolve(next, ally.id, end, prototype, dice, now + 1),
    );
    const w = defense.wheel!;
    const middle = w.startsAt + Math.round(w.periodMs * (0.5 + w.chance / 200));
    const paused = reload(
      resolve(defense, null, { type: "PAUSE" }, prototype, dice, middle),
    );
    expect(() => press(paused, middle)).toThrow();
    const resumeAt = middle + 60_000;
    const resumed = reload(
      resolve(paused, null, { type: "RESUME" }, prototype, dice, resumeAt),
    );
    expect(resumed.wheel).toEqual({
      ...w,
      startsAt: w.startsAt + 60_000,
      endsAt: w.endsAt + 60_000,
    });
    const after = reload(press(resumed, resumeAt));
    expect(after.players[0].hp).toBe(defense.players[0].hp);
    expect(after.events.filter((e) => e.kind === "COUNTER")).toMatchObject([
      { actorId: hero.id, targetId: w.enemyId },
    ]);
    expect(after.enemySequence?.counters).toEqual([hero.id]);
    expect(after.wheel?.playerId).toBe(ally.id);
    expect(() => press(after, resumeAt)).toThrow();
  });

  it("rechaza resultados del cliente y ventanas incompatibles con el guardado", () => {
    const game = aim(encounter());
    const command = {
      commandId: randomUUID(),
      expectedRevision: game.revision,
      action: stop,
    };
    expect(commandSchema.safeParse(command).success).toBe(true);
    for (const fields of [
      { frameMs: -1 },
      { frameMs: 5500 },
      { frameMs: 1.5 },
      { now },
      { chance: 48 },
      { counterChance: 6 },
      { counter: true },
      { hit: true },
      { playerId: game.players[1].id },
      { offset: 0 },
    ])
      expect(
        commandSchema.safeParse({ ...command, action: { ...stop, ...fields } })
          .success,
      ).toBe(false);
    for (const fields of [
      { playerId: game.players[1].id },
      { enemyId: "missing" },
      { enemyId: game.enemies[1].id },
      { chance: game.wheel!.chance === 12 ? 13 : 12 },
      { periodMs: 1234 },
      { counterChance: 3 },
      { offset: 1000 },
      { endsAt: game.wheel!.endsAt + 1 },
      { kind: "dodge" },
    ]) {
      expect(() =>
        validateSave({ ...game, wheel: { ...game.wheel, ...fields } }),
      ).toThrow(expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }));
    }
  });
});
