import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  createGame,
  enableDungeon,
  addPlayer,
  resolve,
  type Game,
} from "@umbral/core";
import { commandSchema, gameViewSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function lobby() {
  let game = createGame(randomUUID(), "ABC234", prototype);
  enableDungeon(game, prototype, 1);
  game = addPlayer(game, randomUUID(), "Ada", "warrior", prototype);
  return addPlayer(game, randomUUID(), "Bea", "mage", prototype);
}
function session() {
  const game = resolve(lobby(), null, { type: "START" }, prototype, () => 1);
  return finishRoom(game);
}
function finishRoom(game: Game, stop = 1) {
  const actor = game.players[0];
  Object.assign(game.enemies[0], { x: actor.x + 1, y: actor.y, hp: 1 });
  if (game.dungeon?.room !== 3)
    for (const enemy of game.enemies.slice(1)) enemy.hp = 0;
  const d20 = resolve(
    game,
    actor.id,
    { type: "ATTACK", targetId: game.enemies[0].id },
    prototype,
    (n) => (n === 20 ? 20 : 1),
  );
  return resolve(
    d20,
    actor.id,
    { type: "ROLL_ATTACK_D6" },
    prototype,
    () => stop,
  );
}
function reload(game: Game) {
  return validateSave(JSON.parse(JSON.stringify(game)));
}
function view(game: Game, playerId: string | null) {
  const raw = projectView(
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
  expect(raw).not.toHaveProperty("treasureItem");
  return gameViewSchema.parse(raw);
}
function draw(game: Game, roll: number) {
  return resolve(
    game,
    game.players[0].id,
    { type: "OPEN_TREASURE", potion: "cleanse" },
    prototype,
    () => roll,
  );
}

describe("seguridad y recuperación del tesoro", () => {
  it("con bolsa llena conserva lo equipado y solo maldice los premios recibidos", () => {
    const party = addPlayer(lobby(), randomUUID(), "Cora", "archer", prototype);
    const active = resolve(party, null, { type: "START" }, prototype, () => 1);
    const treasure = finishRoom(active, 2);
    const [absent, ...others] = treasure.players;
    const piece = (id: string) => {
      const definitionId = "warrior-set-helm";
      const { allowedClasses, ...item } = structuredClone(
        prototype.items[definitionId],
      );
      treasure.items[id] = { ...item, definitionId, id, ownerId: absent.id };
      return id;
    };
    absent.equipment.helmet = piece("old-helmet");
    absent.inventory = absent.inventory.map(
      (id, i) => id ?? piece("spare-" + i),
    );
    const before = reload(treasure);
    const skip = { type: "READY_ABSENT", playerId: absent.id } as const;
    expect(() =>
      resolve(before, others[0].id, skip, prototype, () => 2),
    ).toThrow(expect.objectContaining({ code: "FORBIDDEN" }));
    const saved = reload(resolve(before, null, skip, prototype, () => 2));
    expect(saved.dungeon).toMatchObject({
      ready: [absent.id],
      claimed: [absent.id],
      absent: [absent.id],
    });
    expect(saved.players[0]).toMatchObject({
      inventory: absent.inventory,
      equipment: absent.equipment,
      potions: absent.potions,
      coins: (absent.coins ?? 0) + prototype.treasureCoins,
    });
    expect(saved.items).toEqual(before.items);
    expect(saved.roadStop?.council).toEqual({
      kind: "curse",
      votes: [{ playerId: absent.id, accept: false }],
    });
    expect(() => resolve(saved, null, skip, prototype, () => 2)).toThrow();
    const forged = structuredClone(saved);
    delete forged.dungeon!.absent;
    expect(() => reload(forged)).toThrow();
    let game = saved;
    for (const p of others) {
      game = resolve(
        game,
        p.id,
        { type: "OPEN_TREASURE", potion: null },
        prototype,
        () => 1,
      );
      game = reload(
        resolve(
          game,
          p.id,
          { type: "ROAD_VOTE", accept: true },
          prototype,
          () => 1,
        ),
      );
    }
    expect(view(game, null).roadStop?.council?.result).toBe("passed");
    expect(game.items["old-helmet"]).toEqual(before.items["old-helmet"]);
    expect(game.items[absent.id + ":treasure:1:1"]).toBeUndefined();
    for (const p of others) {
      expect(game.items[p.id + ":treasure:1:1"].gear).toMatchObject({
        cursed: true,
        rarity: "legendary",
      });
      game = resolve(game, p.id, { type: "READY_ROOM" }, prototype, () => 1);
    }
    const next = reload(game);
    expect(next.dungeon?.room).toBe(2);
    expect(next.dungeon?.absent).toBeUndefined();
    expect(next.players[0].inventory).toEqual(absent.inventory);
    expect(next.players[0].equipment).toEqual(absent.equipment);
  });

  it("confirmar una ausencia después del voto conserva el premio, la poción y la decisión", () => {
    const opened = draw(session(), 1);
    const [p] = opened.players;
    const voted = resolve(
      opened,
      p.id,
      { type: "ROAD_VOTE", accept: true },
      prototype,
      () => 1,
    );
    const saved = reload(
      resolve(
        voted,
        null,
        { type: "READY_ABSENT", playerId: p.id },
        prototype,
        () => {
          throw new Error("No debe repetir la tirada de cofre");
        },
      ),
    );
    expect(saved.items).toEqual(opened.items);
    expect(saved.players[0].coins).toBe(p.coins);
    expect(saved.players[0].potions).toEqual(p.potions);
    expect(saved.roadStop?.council?.votes).toEqual([
      { playerId: p.id, accept: true },
    ]);
    expect(saved.dungeon?.ready).toEqual([p.id]);
  });

  it("guarda la victoria sobre el rey sin detonar la escolta ni repetir el premio", () => {
    let game = session();
    for (let room = 1; room <= 2; room++) {
      if (room === 2) game = finishRoom(game);
      for (const p of game.players) {
        game = resolve(
          game,
          p.id,
          { type: "OPEN_TREASURE", potion: null },
          prototype,
          () => 1,
        );
        game = resolve(game, p.id, { type: "READY_ROOM" }, prototype, () => 1);
      }
    }
    expect(game.dungeon?.room).toBe(3);
    const hero = game.players[0];
    Object.assign(game.enemies[1], {
      elite: "explosive",
      x: hero.x,
      y: hero.y - 1,
    });
    const saved = reload(finishRoom(reload(game)));
    expect(saved.enemies.map((e) => e.id)).toEqual(
      game.enemies.map((e) => e.id),
    );
    expect(saved.enemies.every((e) => !e.hp)).toBe(true);
    expect(saved.events.some((e) => e.kind === "DETONATE")).toBe(false);
    expect(view(saved, null).dungeon?.treasure).toBe(true);
    expect(view(saved, hero.id).treasureSlot).toBe("weapon");
    const opened = reload(draw(saved, 1));
    expect(() => draw(opened, 1)).toThrow(
      expect.objectContaining({ code: "ALREADY_CLAIMED" }),
    );
  });

  it("mantiene la dificultad y la vida al recargar, sin admitir ajustes del cliente", () => {
    const party = addPlayer(lobby(), randomUUID(), "Cora", "archer", prototype);
    const active = resolve(party, null, { type: "START" }, prototype, () => 1);
    active.enemies[0].hp = 7;
    const saved = reload(active);
    expect(saved.enemies).toEqual(active.enemies);
    for (const id of [null, saved.players[0].id]) {
      expect(view(saved, id).dungeon?.difficulty).toMatchObject({
        players: 3,
        enemyHpPercent: 130,
        bossHpPercent: 140,
      });
    }
    expect(
      commandSchema.safeParse({
        commandId: randomUUID(),
        expectedRevision: party.revision,
        action: { type: "START", difficulty: active.dungeon!.difficulty },
      }).success,
    ).toBe(false);
    const tampered = structuredClone(saved);
    tampered.dungeon!.difficulty!.enemyAttack = 1;
    expect(() => reload(tampered)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
    const old = structuredClone(saved);
    delete old.dungeon!.formation;
    delete old.dungeon!.encounterSeed;
    delete old.dungeon!.difficulty;
    old.enemies = structuredClone(party.enemies);
    old.enemies[0].hp = 7;
    expect(reload(old).enemies).toEqual(old.enemies);
  });
  it("antes de abrir solo comunica la ranura al dueño, incluso al reconectar", () => {
    const game = reload(session());
    expect(game.dungeon?.treasure).toBe(true);
    const [a, b] = game.players;
    for (const actor of [a.id, b.id, null]) {
      const projected = view(game, actor);
      if (actor) expect(projected.treasureSlot).toBe("helmet");
      else expect(projected).not.toHaveProperty("treasureSlot");
      expect(projected).not.toHaveProperty("gearReward");
      expect(JSON.stringify(projected)).not.toContain(":treasure:");
      expect(JSON.stringify(projected)).not.toContain("-set-helm");
    }
  });
  it.each([1, 2, 3])(
    "conserva la variante %i y la poción sin repetir la apertura",
    (roll) => {
      const treasure = session();
      const [a, b] = treasure.players;
      const id = a.id + ":treasure:1:1";
      const opened = draw(treasure, roll);
      const game = reload(opened);
      if (roll === 1)
        expect(game.items[id].definitionId).toBe("warrior-set-helm");
      expect(game.players[0].equipment.helmet).toBe(id);
      expect(game.items[id]).toEqual(opened.items[id]);
      expect(game.items[id + ":potion"]).toMatchObject({
        ownerId: a.id,
        definitionId: "cleanse",
      });
      for (const actor of [a.id, b.id, null]) {
        const projected = view(game, actor);
        expect(projected.items[id]).toMatchObject(game.items[id]);
        expect(
          projected.events.filter((e) => e.kind === "CHEST_OPEN"),
        ).toMatchObject([{ actorId: a.id, targetId: id }]);
        if (actor === b.id) expect(projected.treasureSlot).toBe("helmet");
        else expect(projected).not.toHaveProperty("treasureSlot");
        expect(JSON.stringify(projected)).not.toContain(b.id + ":treasure:");
      }
      expect(() => draw(game, 2)).toThrow(
        expect.objectContaining({ code: "ALREADY_CLAIMED" }),
      );
    },
  );
  it.each(["slot", "definitionId", "roll", "actorId", "equipment", "gear"])(
    "el cliente no puede fijar %s",
    (key) => {
      const command = {
        commandId: randomUUID(),
        expectedRevision: 42,
        action: { type: "OPEN_TREASURE", potion: null },
      };
      expect(commandSchema.safeParse(command).success).toBe(true);
      expect(
        commandSchema.safeParse({
          ...command,
          action: {
            ...command.action,
            [key]: key === "roll" ? 3 : "warrior-set-helm",
          },
        }).success,
      ).toBe(false);
    },
  );
  it.each(["claims", "owner", "affix", "future", "slot", "forged-id"])(
    "rechaza el guardado si se altera %s",
    (mutation) => {
      const game = draw(session(), 3);
      const [a, b] = game.players;
      const id = a.equipment.helmet!;
      const piece = game.items[id];
      switch (mutation) {
        case "claims":
          game.dungeon!.claimed = [];
          break;
        case "owner":
          piece.ownerId = b.id;
          break;
        case "affix":
          piece.gear!.affix.value += 1;
          break;
        case "forged-id":
        case "future": {
          const replacement =
            mutation === "future" ? a.id + ":treasure:2:2" : randomUUID();
          game.items[replacement] = { ...piece, id: replacement };
          a.equipment.helmet = replacement;
          delete game.items[id];
          break;
        }
        case "slot": {
          const definitionId = "warrior-set-boots";
          const { allowedClasses, ...properties } =
            prototype.items[definitionId];
          game.items[id] = { ...properties, definitionId, id, ownerId: a.id };
          a.inventory[0] = id;
          a.equipment.helmet = null;
          break;
        }
      }
      expect(() => reload(game)).toThrow();
    },
  );
});
