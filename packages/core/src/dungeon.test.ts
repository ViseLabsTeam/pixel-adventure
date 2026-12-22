import { describe, expect, it, vi } from "vitest";
import { levelThresholds, talentTrees } from "@umbral/content";
import { prototype } from "@umbral/content/prototype";
import { applyEffect } from "./status-effects";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateCombat,
  validateStage,
  type Action,
  type Game,
} from "./index";

const ready = { type: "READY_ROOM" } as const;
const open = { type: "OPEN_TREASURE", potion: null } as const;
const end = { type: "END_TURN" } as const;
const talent = {
  type: "LEARN_TALENT",
  talentId: talentTrees.warrior[0].nodes[0].id,
} as const;

function act(
  game: Game,
  action: Action,
  actor: string | null = game.activePlayerId,
) {
  return resolve(game, actor, action, prototype, (sides) =>
    sides === 20 ? 20 : 1,
  );
}
function start(
  stage: 1 | 2 = 1,
  fullParty = false,
  second: "mage" | "necromancer" = "mage",
) {
  let game = createGame("dungeon", "ABC234", prototype);
  enableDungeon(game, prototype, stage);
  game = addPlayer(game, "one", "Ada", "warrior", prototype);
  game = addPlayer(game, "two", "Bea", second, prototype);
  if (fullParty) {
    game = addPlayer(game, "three", "Cora", "archer", prototype);
    game = addPlayer(game, "four", "Dani", "paladin", prototype);
  }
  return act(game, { type: "START" }, null);
}
function strike(game: Game) {
  const target = game.enemies[0];
  Object.assign(target, { x: game.players[0].x + 1, y: game.players[0].y });
  const d20 = act(game, { type: "ATTACK", targetId: target.id });
  expect(d20.dungeon?.treasure).toBe(false);
  expect(d20.pendingAttack?.targetId).toBe(target.id);
  return act(d20, { type: "ROLL_ATTACK_D6" });
}
function clear(game: Game) {
  game.enemies.forEach((enemy, i) => (enemy.hp = i === 0 ? 1 : 0));
  return strike(game);
}
function nextRoom(
  game: Game,
  potion: "tonic" | "cleanse" | "potion" | null = null,
) {
  const first = act(game, { ...open, potion }, "one");
  const second = act(first, open, "two");
  return act(act(second, ready, "two"), ready, "one");
}
function reject(
  game: Game,
  actor: string | null,
  action: Action,
  code: string,
) {
  const before = structuredClone(game);
  expect(() => act(game, action, actor)).toThrow(
    expect.objectContaining({ code }),
  );
  expect(game).toEqual(before);
}

describe("escolta del Rey de los Goblins", () => {
  const throne = () => nextRoom(clear(nextRoom(clear(start()))));
  const power = (game: Game) =>
    game.events.filter((e) => e.kind === "BOSS_POWER" && !e.targetId);

  it("genera dos guardias y un arquero, conserva el rey solitario y rechaza formaciones incompletas", () => {
    const game = throne();
    expect(game.enemies.slice(0, 4).map((e) => e.archetypeId)).toEqual([
      "final-boss",
      "goblin",
      "goblin",
      "goblin-archer",
    ]);
    expect(new Set(game.enemies.map((e) => e.id)).size).toBe(6);
    expect(() => validateStage(game, prototype)).not.toThrow();
    game.enemies.pop();
    expect(() => validateStage(game, prototype)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
    game.enemies = game.enemies.slice(0, 1);
    expect(() => validateStage(game, prototype)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
    delete game.dungeon!.formation;
    delete game.dungeon!.encounterSeed;
    expect(() => validateStage(game, prototype)).not.toThrow();
    const next = act(act(game, end), end);
    expect(next.enemies).toHaveLength(1);
    expect(power(next)).toHaveLength(0);
  });

  it("cada guardia vivo reduce el daño en dos y el arquero no protege", () => {
    const game = throne();
    const damage = () => game.enemies[0].hp - strike(game).enemies[0].hp;
    const protectedHit = damage();
    game.enemies[1].hp = 0;
    expect(damage()).toBe(protectedHit + 2);
    game.enemies[2].hp = 0;
    expect(damage()).toBe(protectedHit + 4);
  });

  it("si un espíritu mata al rey, se cancelan los otros espíritus y las marcas enemigas", () => {
    const party = start(1, false, "necromancer");
    const game = nextRoom(clear(nextRoom(clear(party))));
    game.activePlayerId = "two";
    const [king, first, second, guard] = game.enemies;
    Object.assign(king, { hp: 1, x: 2, y: 3 });
    Object.assign(guard, { x: 1, y: 2 });
    for (const corpse of [first, second]) {
      Object.assign(corpse, { hp: 0, x: 3, y: corpse === first ? 3 : 4 });
      corpse.bound = { sourceId: "two", rounds: 2 };
    }
    const after = act(game, end);
    const events = after.events.slice(game.events.length);
    expect(events.filter((e) => e.kind === "SPIRIT_STRIKE")).toMatchObject([
      { targetId: king.id },
    ]);
    expect(events.some((e) => e.kind === "HAZARD")).toBe(false);
    expect(after.enemies.every((e) => !e.hp && !e.bound)).toBe(true);
    expect(after.dungeon?.treasure).toBe(true);
    validateCombat(after, prototype);
  });

  it("un contraataque letal al rey cancela la ruleta pendiente de la escolta", () => {
    const game = throne();
    game.activePlayerId = "two";
    const [king, guard] = game.enemies;
    Object.assign(king, { x: 2, y: 3, hp: 1 });
    Object.assign(guard, { x: 1, y: 2 });
    applyEffect(king, "freeze", "two");
    const first = resolve(game, "two", end, prototype, () => 1, 1000);
    expect(first.wheel).toMatchObject({ kind: "dodge", enemyId: king.id });
    expect(first.enemySequence).toBeDefined();
    const wheel = first.wheel!;
    expect(wheel.counterChance).toBeGreaterThan(0);
    const stop = (offset: number) =>
      resolve(
        first,
        wheel.playerId,
        { type: "STOP_WHEEL" },
        prototype,
        () => 1,
        wheel.startsAt + offset,
      );
    expect(stop(0).wheel?.enemyId).toBe(guard.id);
    const after = stop(Math.round((wheel.periodMs * wheel.chance) / 200));
    expect(after.events).toContainEqual(
      expect.objectContaining({ kind: "COUNTER", targetId: king.id }),
    );
    expect(after.enemies.every((enemy) => enemy.hp === 0)).toBe(true);
    expect(after.dungeon?.treasure).toBe(true);
    expect(after.wheel).toBeUndefined();
    expect(after.enemySequence).toBeUndefined();
    validateStage(after, prototype);
    validateCombat(after, prototype);
  });

  it("potencia el ataque del guardia, no sus marcas, y pierde el hechizo si está aturdido", () => {
    const game = throne();
    const [king, guard] = game.enemies;
    game.activePlayerId = "two";
    Object.assign(game.players[1], { x: guard.x - 1, y: guard.y });
    for (const enemy of game.enemies) enemy.movement = 0;
    const turn = () =>
      resolve(game, "two", end, prototype, (sides) => (sides === 20 ? 12 : 1));
    const strikeAmount = (result: Game) =>
      result.events.find((e) => e.kind === "ENEMY" && e.actorId === guard.id)!
        .amount!;
    const boosted = turn();
    expect(power(boosted)).toMatchObject([{ actorId: king.id }]);
    expect(
      boosted.events.find((e) => e.kind === "HAZARD" && e.actorId === guard.id),
    ).toMatchObject({ amount: 2 });
    applyEffect(king, "stun", "two");
    const stunned = turn();
    expect(power(stunned)).toHaveLength(0);
    expect(strikeAmount(boosted)).toBe(strikeAmount(stunned) + 2);
  });
});

describe("expedición por salas", () => {
  it.each([1, 2] as const)(
    "sortea una sola pieza compatible por clase en cada sala del nivel %i",
    (stage) => {
      let game = start(stage, true);
      const slots =
        stage === 1
          ? (["helmet", "boots", "weapon"] as const)
          : (["chest", "helmet", "weapon"] as const);
      for (const [i, slot] of slots.entries()) {
        const treasure = clear(game);
        const original = structuredClone(treasure);
        for (const player of treasure.players) {
          const id = player.id + ":treasure:" + stage + ":" + (i + 1);
          expect(treasure.items[id]).toBeUndefined();
          function draw(roll: number) {
            const dice = vi.fn((_sides: number) => roll);
            const rolled = resolve(treasure, player.id, open, prototype, dice);
            expect(dice).toHaveBeenCalledTimes(1);
            expect(dice.mock.calls[0][0]).toBe(3);
            const gear = rolled.items[id];
            expect(gear).toMatchObject({
              id,
              ownerId: player.id,
              slot,
              gear: { set: { id: player.classId } },
            });
            expect(rolled.players[player.slot].equipment[slot]).toBe(id);
            expect(prototype.items[gear.definitionId].allowedClasses).toEqual([
              player.classId,
            ]);
            if (slot === "weapon") expect(gear.gear?.rarity).toBe("legendary");
            expect(rolled.events.at(-1)).toMatchObject({
              kind: "CHEST_OPEN",
              actorId: player.id,
              targetId: id,
            });
            expect(() => validateStage(rolled, prototype)).not.toThrow();
            expect(() =>
              resolve(rolled, player.id, open, prototype, dice),
            ).toThrow(expect.objectContaining({ code: "ALREADY_CLAIMED" }));
            expect(dice).toHaveBeenCalledTimes(1);
            return gear;
          }
          const variants = [1, 2, 3].map(draw);
          expect(new Set(variants.map((v) => v.definitionId)).size).toBe(3);
          expect(new Set(variants.map((v) => v.name)).size).toBe(3);
          expect(variants.map((v) => v.gear!.affix.stat).sort()).toEqual([
            "accuracy",
            "agility",
            "dodge",
          ]);
        }
        expect(treasure).toEqual(original);
        game = treasure;
        for (const p of treasure.players) game = act(game, open, p.id);
        for (const p of treasure.players) game = act(game, ready, p.id);
      }
    },
  );
  it.each([0, 4, 1.5, NaN])(
    "revierte también la poción si el generador devuelve %s",
    (roll) => {
      const game = clear(start());
      const before = structuredClone(game);
      expect(() =>
        resolve(
          game,
          "one",
          { ...open, potion: "potion" },
          prototype,
          () => roll,
        ),
      ).toThrow(expect.objectContaining({ code: "INVALID_ROLL" }));
      expect(game).toEqual(before);
    },
  );
  it.each(["clase ajena", "variante ausente", "atributo repetido"])(
    "detecta %s en el catálogo antes de sortear",
    (scenario) => {
      const game = clear(start());
      const content = structuredClone(prototype);
      const variants = content.treasureVariants["warrior-set-helm"];
      if (scenario === "clase ajena") variants[2] = "mage-set-helm";
      else if (scenario === "variante ausente") variants.pop();
      else
        content.items[variants[1]].gear!.affix.stat =
          content.items[variants[0]].gear!.affix.stat;
      const dice = vi.fn(() => 1);
      expect(() => resolve(game, "one", open, content, dice)).toThrow(
        expect.objectContaining({ code: "CHEST_CONTENT_UNAVAILABLE" }),
      );
      expect(dice).not.toHaveBeenCalled();
    },
  );
  it.each(["inventory", "potions"] as const)(
    "valida el espacio en %s antes de sortear y permite recuperar el cofre",
    (key) => {
      const game = clear(start(2));
      const p = game.players[0];
      const base =
        game.items[key === "inventory" ? p.equipment.weapon! : p.potions[0]!];
      for (const [i, id] of p[key].entries()) {
        if (id) continue;
        const copy = { ...base, id: "extra-" + i };
        game.items[copy.id] = copy;
        p[key][i] = copy.id;
      }
      const before = structuredClone(game);
      const dice = vi.fn(() => 1);
      const action = { ...open, potion: "tonic" } as const;
      expect(() => resolve(game, p.id, action, prototype, dice)).toThrow(
        expect.objectContaining({ code: "INVENTORY_FULL" }),
      );
      expect(dice).not.toHaveBeenCalled();
      expect(game).toEqual(before);
      const freed =
        key === "inventory"
          ? act(game, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id)
          : game;
      const after = resolve(
        freed,
        p.id,
        key === "inventory" ? action : open,
        prototype,
        dice,
      );
      expect(dice).toHaveBeenCalledTimes(1);
      expect(after.dungeon?.claimed).toEqual([p.id]);
      expect(after.players[0].inventory).toContain(p.equipment.chest);
      if (key === "potions")
        expect(after.players[0].potions).toEqual(p.potions);
    },
  );
  it("rechaza acciones ajenas y pociones inválidas sin tirar el dado", () => {
    const game = clear(start());
    const dice = vi.fn(() => 1);
    expect(() => resolve(game, "intruder", open, prototype, dice)).toThrow();
    expect(() =>
      resolve(
        game,
        "one",
        { ...open, potion: "helmet" } as unknown as Action,
        prototype,
        dice,
      ),
    ).toThrow();
    expect(dice).not.toHaveBeenCalled();
    expect(game.dungeon?.claimed).toEqual([]);
  });
  it("solo se habilita en un lobby aún vacío", () => {
    const game = createGame("dungeon", "ABC234", prototype);
    const occupied = addPlayer(game, "one", "Ada", "warrior", prototype);
    expect(() => enableDungeon(occupied, prototype, 1)).toThrow();
    enableDungeon(game, prototype, 2);
    expect(() => enableDungeon(game, prototype, 1)).toThrow();
    expect(() => enableDungeon(start(), prototype, 2)).toThrow();
  });
  it("no adelanta experiencia ni tesoro por una baja parcial", () => {
    const game = start(2);
    expect(game.enemies.slice(0, 2).map((e) => e.archetypeId)).toEqual([
      "moon-specter",
      "abyss-siren",
    ]);
    game.enemies[0].hp = 1;
    const next = strike(game);
    expect(next.enemies[0].hp).toBe(0);
    expect(next.enemies.slice(1).every((enemy) => enemy.hp > 0)).toBe(true);
    expect(next.players.map((p) => p.progress?.xp)).toEqual([0, 0]);
    expect(next.dungeon?.treasure).toBe(false);
    expect(next.activePlayerId).toBe("one");
    reject(next, "one", open, "WRONG_PHASE");
  });
  it("recorre las nueve fases, elimina la escolta con cada jefe y espera la última confirmación para ganar", () => {
    let game = start();
    const expected = [
      "goblin",
      "sentinel",
      "final-boss",
      "moon-specter",
      "crystal-guardian",
      "selene",
      "ash-miner",
      "iron-warden",
      "varkhul",
    ];
    const rewards = new Set<string>();
    for (const [i, first] of expected.entries()) {
      const stage = Math.floor(i / 3) + 1,
        room = (i % 3) + 1;
      expect(game).toMatchObject({
        stage,
        round: 1,
        status: "ACTIVE",
        encounterMode: "COMBAT",
        activePlayerId: "one",
        dungeon: { room, treasure: false, claimed: [], ready: [] },
      });
      expect(game.enemies[0].archetypeId).toBe(first);
      expect(game.enemies.every((e) => e.hp === e.maxHp)).toBe(true);
      expect(() => validateStage(game, prototype)).not.toThrow();
      if (room === 3) {
        expect(game.enemies.length).toBeGreaterThan(1);
        const kills = game.players[0].battleStats!.kills;
        game.enemies[0].hp = 1;
        game = strike(game);
        expect(game.enemies.every((enemy) => enemy.hp === 0)).toBe(true);
        expect(game.players[0].battleStats!.kills).toBe(kills + 1);
        reject(game, "one", end, "WRONG_PHASE");
      } else game = clear(game);
      expect(game).toMatchObject({
        activePlayerId: null,
        status: "ACTIVE",
        pendingAttack: null,
        dungeon: { room, treasure: true, claimed: [], ready: [] },
      });
      const xp = levelThresholds[Math.min(i + 1, 5)];
      expect(game.players.map((p) => p.progress?.xp)).toEqual([xp, xp]);
      expect(() => validateStage(game, prototype)).not.toThrow();
      for (const actor of ["two", "one"]) {
        const before = game.players.find((p) => p.id === actor)!;
        if (i === 5 || i === 8) {
          expect(before.inventory.every(Boolean)).toBe(true);
          reject(game, actor, open, "INVENTORY_FULL");
          game = act(
            game,
            { type: "DISCARD_ITEM", itemId: before.inventory[0]! },
            actor,
          );
        }
        game = act(game, open, actor);
        const player = game.players.find((p) => p.id === actor)!;
        const added = Object.values(player.equipment).filter(
          (id) => id && !Object.values(before.equipment).includes(id),
        );
        expect(added).toHaveLength(1);
        const item = game.items[added[0]!];
        expect(item).toMatchObject({
          ownerId: actor,
          gear: { set: { id: player.classId } },
        });
        expect(rewards.has(item.id)).toBe(false);
        rewards.add(item.id);
        const prior = before.equipment[item.slot!];
        if (prior) expect(player.inventory).toContain(prior);
        if (room === 3)
          expect(item).toMatchObject({
            slot: "weapon",
            gear: { rarity: "legendary" },
          });
        expect(player.potions).toEqual(before.potions);
        expect(() => validateStage(game, prototype)).not.toThrow();
      }
      game = act(game, ready, "two");
      expect(game.status).toBe("ACTIVE");
      expect(game.dungeon?.ready).toEqual(["two"]);
      expect(game.dungeon?.treasure).toBe(true);
      game = act(game, ready, "one");
    }
    expect(game).toMatchObject({
      stage: 3,
      status: "WON",
      activePlayerId: null,
      dungeon: { room: 3 },
    });
    expect(() => validateStage(game, prototype)).not.toThrow();
    expect(rewards.size).toBe(18);
    reject(game, "one", ready, "WRONG_PHASE");
  });
  it("exige identidad y orden de acciones, permite talentos en tesoro y bloquea los listos", () => {
    const game = start();
    for (const action of [ready, open, talent])
      reject(game, "one", action, "WRONG_PHASE");
    const treasure = clear(game);
    reject(treasure, null, open, "NOT_YOUR_TURN");
    reject(treasure, "intruder", open, "FORBIDDEN");
    reject(treasure, "two", ready, "CHEST_CLOSED");
    reject(treasure, "one", end, "WRONG_PHASE");
    reject(treasure, "one", { type: "ROLL_MOVEMENT" }, "WRONG_PHASE");
    reject(treasure, "one", { type: "CLAIM_GEAR", level: 2 }, "WRONG_PHASE");
    const learned = act(treasure, talent, "one");
    expect(learned.players[0].progress?.talents).toEqual([talent.talentId]);
    const claimed = act(learned, open, "two");
    reject(claimed, "two", open, "ALREADY_CLAIMED");
    const waiting = act(claimed, ready, "two");
    reject(waiting, "two", ready, "WRONG_PHASE");
    reject(waiting, "two", open, "WRONG_PHASE");
    expect(waiting.dungeon?.claimed).toEqual(["two"]);
  });
  it("permite al caído elegir equipo y restaura al grupo sin trasladar estados a la siguiente sala", () => {
    const game = start();
    game.players[1].hp = 0;
    game.players[0].hp = 5;
    game.players[0].tonic = 2;
    game.players[0].effects = [
      { kind: "poison", remaining: 1, sourceId: "snake" },
    ];
    const treasure = clear(game);
    expect(treasure.players[1].hp).toBe(0);
    const next = nextRoom(treasure, "potion");
    for (const player of next.players) {
      expect(player.hp).toBe(player.stats.maxHp);
      expect(player.tonic).toBeUndefined();
      expect(player.effects).toBeUndefined();
    }
    expect(next.players[0].potions.filter(Boolean)).toHaveLength(2);
  });
  it("purifica estados y cura ocho PV al beber, sin conservar el objeto", () => {
    const game = nextRoom(clear(start()), "cleanse");
    const actor = game.players[0];
    actor.hp -= 11;
    actor.effects = [
      { kind: "poison", sourceId: "snake", remaining: 2 },
      { kind: "root", sourceId: "willow", remaining: 1 },
    ];
    const itemId = actor.potions.find(
      (id) => id && game.items[id].definitionId === "cleanse",
    )!;
    const next = act(game, { type: "USE_ITEM", itemId });
    expect(next.players[0].hp).toBe(actor.hp + 8);
    expect(next.players[0].effects).toBeUndefined();
    expect(next.actionUsed).toBe(true);
    expect(next.items[itemId]).toBeUndefined();
  });
  it("el tónico cura seis PV, suma tres de daño y expira al finalizar los dos turnos útiles", () => {
    const game = nextRoom(clear(start()), "tonic");
    const actor = game.players[0];
    actor.hp -= 9;
    const itemId = actor.potions.find(
      (id) => id && game.items[id].definitionId === "tonic",
    )!;
    let next = act(game, { type: "USE_ITEM", itemId });
    expect(next.players[0].hp).toBe(actor.hp + 6);
    expect(next.players[0].tonic).toBe(3);
    expect(next.items[itemId]).toBeUndefined();
    for (const remaining of [2, 1, undefined]) {
      next = act(next, end);
      expect(next.players[0].tonic).toBe(remaining);
      if (!remaining) break;
      next = act(next, end);
      const unbuffed = structuredClone(next);
      delete unbuffed.players[0].tonic;
      const damage = (g: Game) =>
        strike(g)
          .events.filter((e) => e.kind === "ATTACK")
          .at(-1)!.amount!;
      expect(damage(structuredClone(next))).toBe(damage(unbuffed) + 3);
    }
  });
  it.each([
    "map",
    "enemy",
    "premature",
    "unknown",
    "unclaimed",
    "duplicate",
    "active",
    "room",
    "won",
  ])("rechaza guardados inconsistentes %s", (scenario) => {
    const game = act(clear(start()), open, "one");
    const d = game.dungeon!;
    switch (scenario) {
      case "map":
        game.map.walls.pop();
        break;
      case "enemy":
        game.enemies.pop();
        break;
      case "premature":
        game.enemies[0].hp = 1;
        break;
      case "unknown":
        d.claimed.push("unknown");
        break;
      case "unclaimed":
        d.ready.push("two");
        break;
      case "duplicate":
        d.claimed.push("one");
        break;
      case "active":
        game.activePlayerId = "one";
        break;
      case "room":
        d.room = 3;
        break;
      case "won":
        game.status = "WON";
        break;
    }
    expect(() => validateStage(game, prototype)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  });
});
