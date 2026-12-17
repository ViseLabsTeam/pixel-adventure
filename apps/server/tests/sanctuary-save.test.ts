import { randomUUID } from "node:crypto";
import { describe, it, expect } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  createGame,
  addPlayer,
  enableSanctuary,
  enablePerception,
  resolve,
  type Game,
} from "@umbral/core";
import {
  commandSchema,
  createCampaignSchema,
  gameViewSchema,
} from "@umbral/protocol";
import { projectView } from "../src/application/campaigns";
import { validateSave } from "../src/persistence/database";

function session(stage: 1 | 2 = 2) {
  let g = createGame(randomUUID(), "ABC234", prototype);
  if (stage === 2) enableSanctuary(g, prototype);
  else {
    g.stage = 1;
    enablePerception(g);
  }
  g = addPlayer(g, randomUUID(), "Ada", "warrior", prototype);
  g = addPlayer(g, randomUUID(), "Bea", "mage", prototype);
  return resolve(g, null, { type: "START" }, prototype, () => 1);
}
function reload(game: Game) {
  return validateSave(JSON.parse(JSON.stringify(game)));
}
function view(game: Game, index: number | null = 0) {
  const playerId = index === null ? null : game.players[index].id;
  return gameViewSchema.parse(
    projectView(
      game,
      {
        campaignId: game.id,
        role: playerId ? "PLAYER" : "DISPLAY",
        playerId,
        tokenHash: "test",
      },
      game.players.map((p) => p.id),
      null,
    ),
  );
}
function waiting() {
  const game = session(1);
  for (const item of game.interactables)
    if (item.kind === "pillar") item.used = true;
  game.enemies.push({
    ...prototype.finalBoss,
    x: 0,
    y: 0,
    hp: 0,
    awareness: { facing: "E" },
  });
  const exit = game.zones.find((z) => z.kind === "exit")!;
  Object.assign(game.players[0], { x: exit.x, y: exit.y });
  return resolve(
    game,
    game.activePlayerId,
    { type: "INTERACT", targetId: exit.id },
    prototype,
    () => 1,
  );
}

describe("persistencia del santuario", () => {
  it("mantiene el mapa de una expedición previa sin agregar cofres debajo de los jugadores", () => {
    const game = session();
    const { x, y } = game.chests[0];
    Object.assign(game.players[0], { x, y });
    delete game.sanctuaryVersion;
    game.chests = [];
    game.interactables = [];
    game.zones = [];
    const restored = reload(game);
    expect(restored.sanctuaryVersion).toBeUndefined();
    expect(view(restored)).toMatchObject({
      stage: 2,
      chests: [],
      interactables: [],
      zones: [],
    });
    expect(restored.players[0]).toMatchObject({ x, y });
  });
  it.each([
    "legacy",
    "missing",
    "duplicate",
    "position",
    "overlap",
    "item",
    "foreign",
    "repeated",
    "snake",
    "stage",
  ] as const)(
    "rechaza una configuración adulterada de objetos lunares %s",
    (scenario) => {
      const game = session();
      const chest = game.chests[0];
      switch (scenario) {
        case "legacy":
          delete game.sanctuaryVersion;
          break;
        case "missing":
          game.zones = [];
          game.interactables = [];
          game.chests = [];
          break;
        case "duplicate":
          game.interactables[1].id = game.interactables[0].id;
          break;
        case "position":
          game.zones[0].x++;
          break;
        case "overlap":
          Object.assign(game.players[0], { x: chest.x, y: chest.y });
          break;
        case "item":
          game.interactables.find((i) => i.kind === "lotus")!.itemDefinition =
            game.items[game.players[0].inventory[0]!].definitionId;
          break;
        case "foreign":
          game.fountainUsed = [randomUUID()];
          break;
        case "repeated":
          game.fountainUsed = [game.players[0].id, game.players[0].id];
          break;
        case "snake":
          chest.opened = true;
          break;
        case "stage":
          Object.assign(game, session(1), { sanctuaryVersion: 1 });
          break;
      }
      expect(() => reload(game)).toThrow(
        expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
      );
    },
  );
  it("la fuente guarda usos personales y la mesa no delata quién bebió", () => {
    const game = session();
    const { x, y, id } = game.zones[0];
    Object.assign(game.players[0], { x, y });
    game.players[0].hp -= 10;
    expect(view(game).zones[0].used).toBe(false);
    const restored = reload(
      resolve(
        game,
        game.activePlayerId,
        { type: "INTERACT", targetId: id },
        prototype,
        () => 1,
      ),
    );
    expect(restored.fountainUsed).toEqual([game.players[0].id]);
    expect(view(restored).zones[0].used).toBe(true);
    expect(view(restored, 1).zones[0].used).toBe(false);
    expect(view(restored, null).zones[0]).not.toHaveProperty("used");
    for (const index of [0, 1, null]) {
      const projected = view(restored, index);
      expect(projected).not.toHaveProperty("fountainUsed");
      expect(projected.interactables).toHaveLength(7);
      for (const item of [...projected.interactables, ...projected.chests])
        expect(item).not.toHaveProperty("itemDefinition");
      for (const chest of projected.chests) {
        expect(chest).not.toHaveProperty("lootId");
        expect(chest).not.toHaveProperty("pendingLoot");
      }
    }
  });
  it("recupera una sola serpiente y rechaza desligarla del cofre", () => {
    const game = session();
    const chest = game.chests[0];
    Object.assign(game.players[0], { x: chest.x - 1, y: chest.y });
    const restored = reload(
      resolve(
        game,
        game.activePlayerId,
        { type: "INTERACT", targetId: chest.id },
        prototype,
        () => 3,
      ),
    );
    expect(
      restored.enemies.filter((e) => e.archetypeId === "snake"),
    ).toHaveLength(1);
    expect(view(restored, null).chests[0]).not.toHaveProperty("pendingLoot");
    restored.chests[0].opened = false;
    expect(() => reload(restored)).toThrow();
  });
  it("solo la mesa muestra el indicador de botín y solo el héroe compatible recibe el objeto pendiente", () => {
    const game = session();
    const chest = game.chests[0];
    const player = game.players[0];
    Object.assign(player, { x: chest.x - 1, y: chest.y });
    const id = randomUUID();
    game.items[id] = { ...game.items[player.inventory[0]!], id };
    player.inventory[player.inventory.indexOf(null)] = id;
    const restored = reload(
      resolve(
        game,
        game.activePlayerId,
        { type: "INTERACT", targetId: chest.id },
        prototype,
        (sides) => (sides === 3 ? 1 : 91),
      ),
    );
    const loot = restored.chests[0].lootId!;
    expect(restored.items[loot]).toMatchObject({
      ownerId: "",
      gear: { rarity: "legendary", set: { id: "warrior" } },
    });
    expect(view(restored).chests[0].lootId).toBe(loot);
    expect(view(restored).items[loot].gear).toEqual(restored.items[loot].gear);
    for (const index of [0, 1])
      expect(view(restored, index).chests[0]).not.toHaveProperty("pendingLoot");
    expect(view(restored, null).chests[0].pendingLoot).toBe(true);
    for (const index of [1, null]) {
      const projected = view(restored, index);
      expect(projected.chests[0]).not.toHaveProperty("lootId");
      expect(projected.items[loot]).toBeUndefined();
      expect(JSON.stringify(projected)).not.toContain(loot);
    }
  });
  it("valida la creación y rechaza comandos que adelantan la etapa o el cruce", () => {
    expect(createCampaignSchema.safeParse({ stage: 2 }).success).toBe(true);
    for (const stage of [0, 3, "2", 2.5])
      expect(createCampaignSchema.safeParse({ stage }).success).toBe(false);
    const command = { commandId: randomUUID(), expectedRevision: 5 };
    const action = { type: "INTERACT", targetId: "exit" };
    expect(commandSchema.safeParse({ ...command, action }).success).toBe(true);
    for (const extra of [
      { stage: 2 },
      { crossed: true },
      { playerId: randomUUID() },
    ]) {
      expect(
        commandSchema.safeParse({ ...command, ...extra, action }).success,
      ).toBe(false);
      expect(
        commandSchema.safeParse({ ...command, action: { ...action, ...extra } })
          .success,
      ).toBe(false);
    }
  });
  it("no convierte una campaña antigua en una partida con etapas", () => {
    const game = session(1);
    delete game.stage;
    const recovered = reload(game);
    expect(recovered.stage).toBeUndefined();
    expect(view(recovered).stage).toBeUndefined();
  });
  it("restaura un viajero que ya cruzó y no le permite actuar", () => {
    const game = reload(waiting());
    const projected = view(game);
    expect(projected.stage).toBe(1);
    expect(projected.players[0].crossed).toBe(true);
    expect(projected.activePlayerId).toBe(game.players[1].id);
    expect(() =>
      resolve(
        game,
        game.players[0].id,
        { type: "END_TURN" },
        prototype,
        () => 1,
      ),
    ).toThrow();
  });
  it.each(["turned", "dead", "far", "king", "pillar", "legacy"] as const)(
    "rechaza viaje pendiente adulterado %s",
    (scenario) => {
      const game = waiting();
      const first = game.players[0];
      switch (scenario) {
        case "turned":
          game.activePlayerId = first.id;
          break;
        case "dead":
          first.hp = 0;
          break;
        case "far":
          first.x += 3;
          break;
        case "king":
          game.enemies.find((e) => e.id === prototype.finalBoss.id)!.hp = 1;
          break;
        case "pillar":
          game.interactables.find((i) => i.kind === "pillar")!.used = false;
          break;
        case "legacy":
          delete game.stage;
          break;
      }
      expect(() => reload(game)).toThrow(
        expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
      );
    },
  );
  it.each([
    "stage",
    "width",
    "walls",
    "water",
    "missing",
    "duplicate",
    "species",
    "chest",
    "crossed",
    "perception",
    "active-without-selene",
    "won-before-selene",
  ] as const)("rechaza escenario o apariciones alteradas %s", (scenario) => {
    const game = session();
    switch (scenario) {
      case "stage":
        game.stage = 1;
        break;
      case "active-without-selene":
        game.enemies.find((e) => e.archetypeId === "selene")!.hp = 0;
        break;
      case "won-before-selene":
        game.status = "WON";
        game.activePlayerId = null;
        break;
      case "width":
        game.map.width++;
        break;
      case "walls":
        game.map.walls.pop();
        break;
      case "water":
        Object.assign(game.players[0], { x: 0, y: 0 });
        break;
      case "missing":
        game.enemies.pop();
        break;
      case "duplicate":
        game.enemies[0].id = game.enemies[1].id;
        break;
      case "species":
        game.enemies[0].archetypeId = "goblin";
        break;
      case "chest":
        game.chests.push({
          id: "old",
          x: 21,
          y: 45,
          itemDefinition: "potion",
          opened: false,
        });
        break;
      case "crossed":
        game.players[0].crossed = true;
        break;
      case "perception":
        delete game.perceptionVersion;
        for (const enemy of game.enemies) delete enemy.awareness;
        break;
    }
    expect(() => reload(game)).toThrow(
      expect.objectContaining({ code: "INCOMPATIBLE_SAVE" }),
    );
  });
  it("conserva las raíces tras recargar sin prolongar la duración y rechaza efectos mal asignados", () => {
    const game = session();
    const willow = game.enemies.find((e) => e.archetypeId === "cursed-willow")!;
    const root = { kind: "root", remaining: 1, sourceId: willow.id } as const;
    game.players[0].effects = [root];
    const restored = reload(game);
    expect(view(restored).stage).toBe(2);
    expect(view(restored).players[0].effects).toEqual([root]);
    expect(() =>
      resolve(
        restored,
        restored.activePlayerId,
        { type: "ROLL_MOVEMENT" },
        prototype,
        () => 1,
      ),
    ).toThrow(expect.objectContaining({ code: "ROOTED" }));
    const expired = reload(
      resolve(
        restored,
        restored.activePlayerId,
        { type: "END_TURN" },
        prototype,
        () => 1,
      ),
    );
    expect(expired.players[0].effects ?? []).toEqual([]);
    game.players[0].effects = [{ ...root, remaining: 2 }];
    expect(() => reload(game)).toThrow();
    delete game.players[0].effects;
    willow.effects = [root];
    expect(() => reload(game)).toThrow();
  });
});
