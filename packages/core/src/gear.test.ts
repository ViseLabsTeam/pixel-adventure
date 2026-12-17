import { describe, expect, it } from "vitest";
import { prototype, spawnEnemy, statsAtLevel } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  effectiveStats,
  resolve,
  type Game,
  type ClassId,
  type Action,
  type Dice,
} from "./index";

const noDice: Dice = () => {
  throw new Error("Tirada inesperada");
};
function setup(hero: ClassId = "warrior", xp = 500) {
  let game = createGame("gear", "ABC234", prototype);
  game = addPlayer(game, "one", "Ada", hero, prototype);
  game = addPlayer(
    game,
    "two",
    "Bea",
    hero === "mage" ? "archer" : "mage",
    prototype,
  );
  const player = game.players[0];
  player.progress = { xp, talents: [] };
  player.stats = statsAtLevel(hero, xp === 500 ? 6 : xp === 0 ? 1 : 2);
  player.hp = player.stats.maxHp;
  game.map.walls = [];
  game.enemies = [
    { ...spawnEnemy("goblin", player.x + 1, player.y), hp: 200, maxHp: 200 },
  ];
  game.chests = [
    {
      id: "box",
      x: player.x,
      y: player.y + 1,
      opened: false,
      itemDefinition: "potion",
    },
  ];
  return resolve(game, null, { type: "START" }, prototype, noDice);
}
function act(game: Game, action: Action, dice: Dice = noDice) {
  return resolve(game, game.activePlayerId, action, prototype, dice);
}
function claim(game: Game, level: number) {
  return act(game, { type: "CLAIM_GEAR", level });
}
function equip(game: Game, itemId: string) {
  return act({ ...game, actionUsed: false }, { type: "EQUIP", itemId });
}
function open(game: Game, dice: Dice = noDice) {
  return act(
    { ...game, actionUsed: false },
    { type: "INTERACT", targetId: "box" },
    dice,
  );
}
const heroes = ["paladin", "warrior", "mage", "archer"] as const;

describe("equipo por nivel", () => {
  it.each(heroes)(
    "concede a %s las cinco piezas de su clase en orden, una sola vez",
    (hero) => {
      let game = setup(hero);
      delete game.players[0].claimedGearLevel;
      const slots = ["helmet", "boots", "chest", "weapon", "weapon"];
      const rarities = ["rare", "rare", "epic", "epic", "legendary"];
      const ids = new Set<string>();
      for (const [index, slot] of slots.entries()) {
        const level = index + 2;
        const before = structuredClone(game);
        const next = claim(game, level);
        expect(game).toEqual(before);
        expect(next.players[0].claimedGearLevel).toBe(level);
        expect(next.players[1]).toEqual(game.players[1]);
        expect(next.players[0].progress).toEqual(game.players[0].progress);
        expect(next.players[0].resource).toBe(game.players[0].resource);
        expect(next.actionUsed).toBe(game.actionUsed);
        expect(next.movementLeft).toBe(game.movementLeft);
        const added = Object.values(next.items).filter(
          (item) => !Object.hasOwn(game.items, item.id),
        );
        expect(added).toHaveLength(1);
        const [item] = added;
        ids.add(item.id);
        expect(item).toMatchObject({
          slot,
          ownerId: "one",
          definitionId: prototype.levelGear[hero][index],
          gear: { rarity: rarities[index], set: { id: hero } },
        });
        expect(prototype.items[item.definitionId].allowedClasses).toEqual([
          hero,
        ]);
        expect(item.gear).toEqual(prototype.items[item.definitionId].gear);
        expect(next.players[0].inventory).toContain(item.id);
        game = equip(next, item.id);
        expect(() => claim(game, level)).toThrow();
      }
      expect(ids.size).toBe(5);
      expect(() => claim(game, 7)).toThrow();
    },
  );
  it("no pierde la recompensa al llenar la bolsa y permite reclamar tras gastar la acción", () => {
    const game = claim(setup(), 2);
    const before = structuredClone(game);
    expect(() => claim(game, 3)).toThrow(
      expect.objectContaining({ code: "INVENTORY_FULL" }),
    );
    expect(game).toEqual(before);
    const free = equip(
      game,
      game.players[0].inventory.find(
        (id) => id && game.items[id].slot === "helmet",
      )!,
    );
    expect(free.actionUsed).toBe(true);
    const next = claim(free, 3);
    expect(next.actionUsed).toBe(true);
    expect(next.players[0].claimedGearLevel).toBe(3);
  });
  it("rechaza niveles no alcanzados, saltos, actor ajeno, caído y daño pendiente", () => {
    const game = setup("archer", 0);
    expect(() => claim(game, 2)).toThrow();
    const ready = setup("mage");
    const snapshot = structuredClone(ready);
    for (const level of [0, 1, 2.5, 3, 6, 7])
      expect(() => claim(ready, level)).toThrow();
    expect(() =>
      resolve(
        ready,
        "two",
        { type: "CLAIM_GEAR", level: 2 },
        prototype,
        noDice,
      ),
    ).toThrow(expect.objectContaining({ code: "NOT_YOUR_TURN" }));
    const pending = act(
      ready,
      { type: "ATTACK", targetId: "goblin", ability: "basic" },
      () => 1,
    );
    expect(() => claim(pending, 2)).toThrow(
      expect.objectContaining({ code: "ATTACK_PENDING" }),
    );
    expect(ready).toEqual(snapshot);
    ready.players[0].hp = 0;
    expect(() => claim(ready, 2)).toThrow(
      expect.objectContaining({ code: "PLAYER_DEAD" }),
    );
  });
  it("descartar una pieza no habilita un segundo reclamo", () => {
    const game = claim(setup("paladin", 50), 2);
    const itemId = game.players[0].inventory.find(
      (id) => id && game.items[id].gear,
    )!;
    const after = act(game, { type: "DISCARD_ITEM", itemId });
    expect(after.items[itemId]).toBeUndefined();
    expect(() => claim(after, 2)).toThrow();
  });
});

describe("cofres manuales", () => {
  it.each([
    [1, "rare"],
    [65, "rare"],
    [66, "epic"],
    [90, "epic"],
    [91, "legendary"],
    [100, "legendary"],
  ] as const)(
    "un arma con D100 %i respeta el límite de rareza %s y la clase",
    (roll, rarity) => {
      for (const hero of heroes) {
        const game = setup(hero);
        const rolls: number[] = [];
        const next = open(game, (sides) => {
          rolls.push(sides);
          return sides === 3 ? 1 : roll;
        });
        expect(rolls).toEqual([3, 100]);
        const item = next.items[next.chests[0].lootId!];
        expect(item).toMatchObject({
          slot: "weapon",
          ownerId: "one",
          gear: { rarity, set: { id: hero } },
        });
        expect(prototype.items[item.definitionId].allowedClasses).toEqual([
          hero,
        ]);
        expect(next.chests[0].itemDefinition).toBe(item.definitionId);
      }
    },
  );
  it.each([2, 3])("no tira rareza al obtener categoría %i", (outcome) => {
    const rolls: number[] = [];
    open(setup(), (sides) => {
      rolls.push(sides);
      return outcome;
    });
    expect(rolls).toEqual([3]);
  });
  it("fija el arma pendiente con bolsa llena, rechaza al aliado y permite recoger sin otra tirada", () => {
    const game = claim(setup(), 2);
    const full = open(game, (sides) => (sides === 3 ? 1 : 100));
    const id = full.chests[0].lootId!;
    expect(full.items[id]).toMatchObject({
      ownerId: "",
      gear: { rarity: "legendary" },
    });
    const restored = structuredClone(full);
    expect(() => open(restored)).toThrow(
      expect.objectContaining({ code: "INVENTORY_FULL" }),
    );
    const foreign = structuredClone(restored);
    foreign.activePlayerId = "two";
    Object.assign(foreign.players[1], {
      x: foreign.chests[0].x + 1,
      y: foreign.chests[0].y,
    });
    expect(() => open(foreign)).toThrow(
      expect.objectContaining({ code: "ITEM_WRONG_CLASS" }),
    );
    expect(restored).toEqual(full);
    const free = equip(restored, restored.players[0].inventory[0]!);
    const collected = open(free);
    expect(collected.items[id]).toEqual({ ...full.items[id], ownerId: "one" });
    expect(collected.players[0].inventory).toContain(id);
    expect(() => open(collected)).toThrow(
      expect.objectContaining({ code: "CHEST_LOCKED" }),
    );
  });
});

describe("afijos y conjuntos", () => {
  it.each(heroes)(
    "los bonos de %s se activan al equipar y se pierden al quitar piezas",
    (hero) => {
      let game = setup(hero);
      const base = structuredClone(game.players[0].stats);
      const stats = () => effectiveStats(game, game.players[0]);
      for (let level = 2; level <= 6; level++) {
        const before = stats();
        game = claim(game, level);
        expect(stats()).toEqual(before);
        const id = game.players[0].inventory.find(
          (id) =>
            id &&
            game.items[id].definitionId ===
              prototype.levelGear[hero][level - 2],
        )!;
        game = equip(game, id);
        const two = level >= 3;
        const three = level >= 4;
        const four = level >= 5;
        const power = level === 6 ? 5 : four ? 4 : 0;
        expect(stats()).toMatchObject({
          accuracy: base.accuracy + 1 + (level === 6 ? 2 : four ? 1 : 0),
          agility: base.agility + Number(two),
          dodge: base.dodge + Number(three) + Number(two && hero === "archer"),
          defense:
            base.defense +
            2 +
            Number(two) +
            (three ? 3 : 0) +
            Number(two && hero === "warrior") +
            (four && hero === "paladin" ? 3 : 0),
          resistance:
            base.resistance +
            1 +
            Number(two) +
            (three ? 2 : 0) +
            (two && hero === "paladin" ? 2 : 0) +
            Number(two && hero === "mage"),
          physicalDamage:
            base.physicalDamage! +
            (hero !== "mage" ? power : 0) +
            (four && (hero === "warrior" || hero === "archer") ? 3 : 0),
          magicDamage:
            base.magicDamage! + (hero === "mage" ? power + (four ? 3 : 0) : 0),
        });
        expect(game.players[0].stats).toEqual(base);
      }
      const full = stats();
      const weapon = game.players[0].equipment.weapon!;
      const spare = game.players[0].inventory[0]!;
      game = act(
        { ...game, actionUsed: false },
        { type: "DISCARD_ITEM", itemId: spare },
      );
      game = act(
        { ...game, actionUsed: false },
        { type: "UNEQUIP", slot: "weapon" },
      );
      expect(stats().accuracy).toBe(base.accuracy + 1);
      expect(stats().magicDamage).toBe(base.magicDamage);
      expect(stats().physicalDamage).toBe(base.physicalDamage);
      expect(stats().defense).toBe(full.defense - (hero === "paladin" ? 3 : 0));
      game = equip(game, weapon);
      expect(stats()).toEqual(full);
    },
  );
  it.each(["warrior", "mage"] as const)(
    "el arma y el conjunto de %s suman daño plano al impacto, sin multiplicarlo por el D6",
    (hero) => {
      let game = setup(hero);
      const attack = (state: Game) => {
        const pending = act(
          { ...state, actionUsed: false },
          { type: "ATTACK", targetId: "goblin", ability: "basic" },
          (sides) => (sides === 100 ? 1 : 20),
        );
        const hit = act(pending, { type: "ROLL_ATTACK_D6" }, () => 6);
        return hit.events.find((e) => e.kind === "ATTACK")!.amount!;
      };
      const normal = attack(game);
      for (let level = 2; level <= 5; level++) {
        game = claim(game, level);
        const id = game.players[0].inventory.find(
          (id) => id && game.items[id].gear,
        )!;
        game = equip(game, id);
      }
      expect(attack(game)).toBe(normal + 4 + 3);
    },
  );
});

describe("daño plano del equipo común", () => {
  it.each(["warrior", "mage"] as const)(
    "%s suma el arma una vez antes de defensa y marca en ataques y respuestas",
    (hero) => {
      const game = setup(hero, 0);
      const first = game.players[0];
      const weapon = first.inventory.find(
        (id) => id && game.items[id].slot === "weapon",
      )!;
      expect(game.items[weapon].gear).toBeUndefined();
      const armed = equip(game, weapon);
      armed.actionUsed = false;
      const enemy = armed.enemies[0];
      const power = hero === "mage" ? 1.35 : 1;
      enemy.defense = hero === "mage" ? 100 : 8;
      enemy.resistance = hero === "mage" ? 10 : 100;
      enemy.effects = [{ kind: "mark", remaining: 2, sourceId: "two" }];
      enemy.accuracy = 4;
      const pending = act(
        armed,
        { type: "ATTACK", targetId: enemy.id, ability: "basic" },
        (sides) => (sides === 20 ? 8 : 1),
      );
      const hit = act(pending, { type: "ROLL_ATTACK_D6" }, () => 1);
      const counter = act(
        act(armed, { type: "END_TURN" }),
        { type: "END_TURN" },
        () => 90,
      );
      const expected = Math.ceil(
        (Math.floor(8 * power) + 2 - (hero === "mage" ? 10 : 8)) * 1.25,
      );
      expect(expected).toBe(3);
      expect(hit.events.find((e) => e.kind === "ATTACK")?.amount).toBe(
        expected,
      );
      expect(counter.events.find((e) => e.kind === "COUNTER")?.amount).toBe(
        expected,
      );
    },
  );
});
