import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prototype, spawnEnemy, statsAtLevel } from "@umbral/content/prototype";
import { addPlayer, createGame, resolve, type Game } from "@umbral/core";
import { commandSchema, gameViewSchema } from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function campaign() {
  let game = createGame(randomUUID(), "ABC234", prototype);
  game = addPlayer(game, randomUUID(), "Ada", "mage", prototype);
  game = addPlayer(game, randomUUID(), "Bea", "warrior", prototype);
  const hero = game.players[0];
  hero.progress = { xp: 125, talents: [] };
  hero.stats = statsAtLevel("mage", 3);
  hero.hp = hero.stats.maxHp;
  delete hero.claimedGearLevel;
  game.map.walls = [];
  game.enemies = [spawnEnemy("goblin", hero.x + 1, hero.y)];
  game.chests = [
    {
      id: "box",
      x: hero.x,
      y: hero.y + 1,
      itemDefinition: "potion",
      opened: false,
    },
  ];
  return resolve(game, null, { type: "START" }, prototype, () => 1);
}
function view(game: Game, index: number | null = 0) {
  const playerId = index === null ? null : game.players[index].id;
  return projectView(
    game,
    {
      campaignId: game.id,
      role: playerId ? "PLAYER" : "DISPLAY",
      playerId,
      tokenHash: "test",
    },
    game.players.map((p) => p.id),
    null,
  );
}
function reload(game: Game) {
  return validateSave(JSON.parse(JSON.stringify(game)));
}
function claimed() {
  const game = campaign();
  const next = resolve(
    game,
    game.activePlayerId,
    { type: "CLAIM_GEAR", level: 2 },
    prototype,
    () => 1,
  );
  const restored = reload(next);
  const item = Object.values(restored.items).find((i) => i.gear)!;
  return { game: restored, item };
}
function fullChest() {
  const { game } = claimed();
  return reload(
    resolve(
      game,
      game.activePlayerId,
      { type: "INTERACT", targetId: "box" },
      prototype,
      (sides) => (sides === 3 ? 1 : 100),
    ),
  );
}

describe("identidad de los viajeros guardados", () => {
  it("recupera dos magos de una mesa anterior con sus objetos por separado", () => {
    const empty = createGame(randomUUID(), "ABC234", prototype);
    const game = addPlayer(empty, randomUUID(), "Ada", "mage", prototype);
    const second = addPlayer(empty, randomUUID(), "Bea", "mage", prototype);
    game.players.push({
      ...second.players[0],
      slot: 1,
      ...prototype.map.spawns[1],
    });
    Object.assign(game.items, second.items);
    const restored = reload(game);
    expect(restored.players).toEqual(game.players);
    expect(restored.items).toEqual(game.items);
  });

  it.each(["id", "slot"] as const)("rechaza un %s repetido", (field) => {
    const game = campaign();
    Object.assign(game.players[1], { [field]: game.players[0][field] });
    expect(() => reload(game)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  });
});

describe("recuperación de los ataques de apoyo", () => {
  function start(classId: "druid" | "bard") {
    let game = createGame(randomUUID(), "ABC234", prototype);
    game = addPlayer(game, randomUUID(), "Ada", classId, prototype);
    game = addPlayer(game, randomUUID(), "Bea", "warrior", prototype);
    const [hero, ally] = game.players;
    hero.resource = prototype.resource.max;
    ally.hp -= 15;
    ally.resource = 0;
    game.map.walls = [];
    game.enemies = [spawnEnemy("goblin", hero.x + 2, hero.y)];
    return resolve(game, null, { type: "START" }, prototype, () => 1);
  }

  it.each(["druid", "bard"] as const)(
    "recupera el especial de %s sin adelantar ni repetir su efecto",
    (classId) => {
      const game = start(classId);
      const [hero, ally] = game.players;
      const rolled = resolve(
        game,
        hero.id,
        { type: "ATTACK", ability: "special", targetId: game.enemies[0].id },
        prototype,
        (sides) => (sides === 20 ? 8 : 1),
      );
      const pending = reload(rolled);
      const projected = gameViewSchema.parse(view(pending));
      expect(projected.players[0].passive).toEqual({
        kind: classId,
        targetId: ally.id,
      });
      expect(ally.resource).toBe(0);
      expect(projected.players[1].resource).toBe(0);
      expect(projected.enemies[0].effects).toBeUndefined();
      const finished = reload(
        resolve(
          pending,
          hero.id,
          { type: "ROLL_ATTACK_D6" },
          prototype,
          () => 2,
        ),
      );
      const result = gameViewSchema.parse(view(finished));
      if (classId === "bard") {
        expect(result.players[1].resource).toBe(75);
      } else {
        expect(result.enemies[0].effects).toEqual([
          { kind: "root", sourceId: hero.id, remaining: 1 },
        ]);
        const forged = structuredClone(finished);
        forged.enemies[0].effects![0].sourceId = ally.id;
        expect(() => reload(forged)).toThrow();
      }
      expect(() =>
        resolve(
          finished,
          hero.id,
          { type: "ROLL_ATTACK_D6" },
          prototype,
          () => 2,
        ),
      ).toThrow();
    },
  );

  it("conserva el área completa de nueve enemigos y rechaza alterar un destino", () => {
    const game = start("bard");
    const first = game.enemies[0];
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        if (dx || dy)
          game.enemies.push(
            spawnEnemy(
              "goblin",
              first.x + dx,
              first.y + dy,
              `echo-${dx}-${dy}`,
            ),
          );
      }
    const rolled = resolve(
      game,
      game.activePlayerId,
      { type: "ATTACK", ability: "ultimate", targetId: first.id },
      prototype,
      () => 1,
    );
    const pending = reload(rolled);
    const projected = gameViewSchema.parse(view(pending));
    expect(projected.pendingAttack?.targetIds).toHaveLength(9);
    const finished = reload(
      resolve(
        pending,
        pending.activePlayerId,
        { type: "ROLL_ATTACK_D6" },
        prototype,
        () => 2,
      ),
    );
    expect(
      gameViewSchema
        .parse(view(finished))
        .enemies.every((e) => e.effects?.[0]?.kind === "stun"),
    ).toBe(true);
    pending.pendingAttack!.targetIds!.pop();
    expect(() => reload(pending)).toThrow();
  });
});

describe("recompensas guardadas", () => {
  it("deriva solo el primer nivel pendiente incluso sin contador previo", () => {
    const before = reload(campaign());
    const projected = gameViewSchema.parse(view(before));
    const helm = prototype.items[prototype.levelGear.mage[0]];
    expect(projected.players[0].gearReward).toEqual({
      level: 2,
      name: helm.name,
      gear: helm.gear,
      defense: helm.defense,
      resistance: helm.resistance,
    });
    expect(projected.players[1].gearReward).toBeUndefined();
    for (const index of [1, null]) {
      const other = view(before, index);
      expect(other.players[0].gearReward).toBeUndefined();
      expect(other.players[0]).not.toHaveProperty("claimedGearLevel");
    }
    const { game, item } = claimed();
    expect(game.players[0].claimedGearLevel).toBe(2);
    expect(item.gear).toEqual(helm.gear);
    const result = gameViewSchema.parse(view(game));
    expect(result.players[0].gearReward).toMatchObject({
      level: 3,
      gear: { rarity: "rare", set: { id: "mage" } },
    });
    expect(result.items[item.id].gear).toEqual(item.gear);
    expect(result.items[item.id].allowedClasses).toEqual(["mage"]);
    expect(reload(game)).toEqual(game);
  });
  it.each([0, 1])(
    "proyecta el daño del arma de la clase del viajero %i",
    (index) => {
      const game = campaign();
      const player = game.players[index];
      player.progress = { xp: 500, talents: [] };
      player.claimedGearLevel = 5;
      player.stats = statsAtLevel(player.classId, 6);
      const result = gameViewSchema.parse(view(reload(game), index));
      const reward = result.players[index].gearReward;
      const weapon = prototype.items[prototype.levelGear[player.classId][4]];
      expect(reward).toMatchObject({
        level: 6,
        name: weapon.name,
        gear: weapon.gear,
        defense: 0,
        resistance: 0,
      });
      expect(reward?.physicalDamage).toBe(weapon.physicalDamage);
      expect(reward?.magicDamage).toBe(weapon.magicDamage);
    },
  );
  it.each([0, 1.5, 4, 7])(
    "rechaza nivel reclamado incompatible %i",
    (claimedGearLevel) => {
      const game = campaign();
      game.players[0].claimedGearLevel = claimedGearLevel;
      expect(() => validateSave(game)).toThrow();
    },
  );
  it.each([
    "id",
    "definitionId",
    "slot",
    "defense",
    "rarity",
    "affix",
    "set",
    "missing",
    "extra",
    "equipped",
  ])("rechaza una pieza alterada en %s", (field) => {
    const { game, item } = claimed();
    const player = game.players[0];
    switch (field) {
      case "id":
        item.id = "forged";
        break;
      case "definitionId":
        item.definitionId = prototype.levelGear.warrior[0];
        break;
      case "slot":
        item.slot = "weapon";
        break;
      case "defense":
        item.defense++;
        break;
      case "rarity":
        Object.assign(item.gear!, { rarity: "legendary" });
        break;
      case "affix":
        Object.assign(item.gear!.affix, { value: 2 });
        break;
      case "set":
        Object.assign(item.gear!.set.four, { value: 9 });
        break;
      case "missing":
        delete item.gear;
        break;
      case "extra":
        game.items[player.inventory[0]!].gear = item.gear;
        break;
      case "equipped":
        player.inventory[player.inventory.indexOf(item.id)] = null;
        player.equipment.boots = item.id;
        break;
    }
    expect(() => validateSave(game)).toThrow();
  });
  it("el cliente pide solo el nivel sin controlar instancia, dueño, metadatos ni afijos", () => {
    const command = { commandId: randomUUID(), expectedRevision: 2 };
    const action = { type: "CLAIM_GEAR", level: 2 };
    expect(commandSchema.safeParse({ ...command, action }).success).toBe(true);
    for (const extra of [
      { level: 1 },
      { level: 7 },
      { level: 2.5 },
      { level: "2" },
      { itemId: "k" },
      { definitionId: prototype.levelGear.mage[4] },
      { actorId: randomUUID() },
      { gear: { rarity: "legendary" } },
      { affix: { value: 5 } },
    ])
      expect(
        commandSchema.safeParse({ ...command, action: { ...action, ...extra } })
          .success,
      ).toBe(false);
  });
});

describe("visibilidad y vínculos del botín", () => {
  it("ofrece objetos según la clase del control y conserva pilares y revividores compartidos", () => {
    const game = campaign();
    const point = {
      x: game.players[0].x,
      y: game.players[0].y + 1,
      used: false,
    };
    game.interactables = [
      {
        ...point,
        id: "staff",
        kind: "prop",
        itemDefinition: "mage-staff",
        name: "Bastón",
      },
      {
        ...point,
        id: "sword",
        kind: "prop",
        itemDefinition: "warrior-sword",
        name: "Espada",
      },
      {
        ...point,
        id: "potion",
        kind: "prop",
        itemDefinition: "potion",
        name: "Poción",
      },
      {
        ...point,
        id: "reviver",
        kind: "reviver",
        itemDefinition: "",
        name: "Revividor",
      },
      {
        ...point,
        id: "pillar",
        kind: "pillar",
        itemDefinition: "",
        name: "Pilar",
      },
    ];
    for (const index of [0, 1]) {
      const projected = gameViewSchema.parse(view(game, index));
      expect(projected.interactables.map((item) => item.id)).toEqual([
        index === 0 ? "staff" : "sword",
        "potion",
        "reviver",
        "pillar",
      ]);
      for (const item of projected.interactables)
        expect(item).not.toHaveProperty("itemDefinition");
    }
  });
  it("oculta el contenido cerrado y muestra solo el botín pendiente compatible al recargar", () => {
    const closed = view(campaign());
    expect(closed.chests[0]).not.toHaveProperty("itemDefinition");
    expect(closed.chests[0]).not.toHaveProperty("lootId");
    const game = fullChest();
    const id = game.chests[0].lootId!;
    expect(game.items[id]).toMatchObject({
      ownerId: "",
      gear: { rarity: "legendary", set: { id: "mage" } },
    });
    const projected = gameViewSchema.parse(view(game));
    expect(projected.chests[0].lootId).toBe(id);
    expect(projected.items[id].gear).toEqual(game.items[id].gear);
    for (const index of [1, null]) {
      const other = view(game, index);
      expect(other.chests[0].lootId).toBeUndefined();
      expect(other.items[id]).toBeUndefined();
      expect(JSON.stringify(other)).not.toContain(id);
    }
    const free = resolve(
      { ...game, actionUsed: false },
      game.activePlayerId,
      { type: "EQUIP", itemId: game.players[0].inventory[0]! },
      prototype,
      () => 1,
    );
    const taken = reload(
      resolve(
        { ...free, actionUsed: false },
        free.activePlayerId,
        { type: "INTERACT", targetId: "box" },
        prototype,
        () => {
          throw new Error("Se volvió a tirar");
        },
      ),
    );
    expect(view(taken).chests[0].lootId).toBeUndefined();
    expect(taken.items[id].ownerId).toBe(game.activePlayerId);
    const discarded = resolve(
      { ...taken, actionUsed: false },
      taken.activePlayerId,
      { type: "DISCARD_ITEM", itemId: id },
      prototype,
      () => 1,
    );
    expect(reload(discarded).items[id]).toBeUndefined();
    expect(view(discarded).chests[0].lootId).toBeUndefined();
  });
  it.each(["closed", "missing", "wrong-definition", "duplicate", "orphan"])(
    "rechaza vínculo de cofre alterado %s",
    (scenario) => {
      const game = fullChest();
      const chest = game.chests[0];
      switch (scenario) {
        case "closed":
          chest.opened = false;
          break;
        case "missing":
          chest.lootId = "missing";
          break;
        case "wrong-definition":
          chest.itemDefinition = "potion";
          break;
        case "duplicate":
          game.chests.push({ ...chest, id: "other", x: chest.x + 1 });
          break;
        case "orphan":
          delete chest.lootId;
          break;
      }
      expect(() => validateSave(game)).toThrow();
    },
  );
});
