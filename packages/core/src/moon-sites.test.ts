import { describe, expect, it } from "vitest";
import { moonSanctuary } from "@umbral/content";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableSanctuary,
  resolve,
  validateStage,
  type Game,
  type Dice,
  type Point,
} from "./index";

function start() {
  let game = createGame("sites", "ABC234", prototype);
  enableSanctuary(game, prototype);
  game = addPlayer(game, "one", "Ada", "warrior", prototype);
  game = addPlayer(game, "two", "Bea", "mage", prototype);
  game = addPlayer(game, "three", "Cora", "archer", prototype);
  return resolve(game, null, { type: "START" }, prototype, () => 1);
}
const objects = (game: Game, kind: string) =>
  game.interactables.filter((item) => item.kind === kind);
const noDice: Dice = () => {
  throw new Error("Tirada inesperada");
};

function approach(game: Game, site: Point, actor = 0) {
  const { x, y } = site;
  const occupied = [
    ...game.enemies,
    ...game.chests,
    ...game.players.filter((_, i) => i !== actor),
  ];
  const free = [
    { x: x - 1, y },
    { x: x + 1, y },
    { x, y: y - 1 },
    { x, y: y + 1 },
  ].find(
    (p) =>
      moonSanctuary.terrain[p.y]?.[p.x] === "1" &&
      !occupied.some((o) => o.x === p.x && o.y === p.y),
  );
  expect(free).toBeDefined();
  Object.assign(game.players[actor], free);
  game.activePlayerId = game.players[actor].id;
  game.actionUsed = false;
}
function interact(game: Game, targetId: string, dice: Dice = noDice) {
  return resolve(
    game,
    game.activePlayerId,
    { type: "INTERACT", targetId },
    prototype,
    dice,
  );
}

describe("interacciones del santuario", () => {
  it("la distancia se mide por pasos cardinales y no se concede una segunda acción", () => {
    const game = start();
    const lotus = objects(game, "lotus")[0];
    Object.assign(game.players[0], { x: lotus.x + 1, y: lotus.y + 1 });
    expect(() => interact(game, lotus.id)).toThrow(
      expect.objectContaining({ code: "OUT_OF_RANGE" }),
    );
    Object.assign(game.players[0], { x: lotus.x, y: lotus.y });
    const next = interact(game, lotus.id);
    expect(next).toMatchObject({
      actionUsed: true,
      phase: "ACTION",
      movementLeft: 0,
    });
    const other = objects(next, "lotus")[1];
    Object.assign(next.players[0], { x: other.x, y: other.y });
    expect(() => interact(next, other.id)).toThrow(
      expect.objectContaining({ code: "ACTION_USED" }),
    );
    expect(other.used).toBe(false);
  });
  it("cuatro lotos conceden pociones únicas, sin consumir el último si las casillas están llenas", () => {
    let game = start();
    const lotuses = objects(game, "lotus");
    expect(lotuses).toHaveLength(4);
    const initial = game.players[0].inventory;
    for (const lotus of lotuses.slice(0, 3)) {
      approach(game, lotus);
      const next = interact(game, lotus.id);
      expect(next.actionUsed).toBe(true);
      expect(next.players[0].inventory).toEqual(initial);
      expect(next.interactables.find((i) => i.id === lotus.id)?.used).toBe(
        true,
      );
      game = next;
    }
    expect(new Set(game.players[0].potions).size).toBe(4);
    for (const id of game.players[0].potions)
      expect(game.items[id!]).toMatchObject({
        ownerId: "one",
        definitionId: "potion",
      });
    const last = lotuses[3];
    approach(game, last);
    const before = structuredClone(game);
    expect(() => interact(game, last.id)).toThrow(
      expect.objectContaining({ code: "INVENTORY_FULL" }),
    );
    expect(game).toEqual(before);
    approach(game, lotuses[0], 1);
    expect(() => interact(game, lotuses[0].id)).toThrow(
      expect.objectContaining({ code: "ALREADY_USED" }),
    );
    approach(game, last, 1);
    const next = interact(game, last.id);
    expect(next.players[1].potions.filter(Boolean)).toHaveLength(2);
    expect(objects(next, "lotus").every((i) => i.used)).toBe(true);
  });
  it("los obeliscos se agotan por separado y se comparten entre héroes", () => {
    const game = start();
    const [first, second] = objects(game, "obelisk");
    approach(game, first);
    game.players[0].resource = 300;
    expect(() => interact(game, first.id)).toThrow(
      expect.objectContaining({ code: "RESOURCE_FULL" }),
    );
    expect(first.used).toBe(false);
    expect(game.actionUsed).toBe(false);
    game.players[0].resource = 260;
    const next = interact(game, first.id);
    expect(next.players[0].resource).toBe(300);
    expect(next.actionUsed).toBe(true);
    expect(objects(next, "obelisk").map((i) => i.used)).toEqual([true, false]);
    approach(next, first, 1);
    expect(() => interact(next, first.id)).toThrow(
      expect.objectContaining({ code: "ALREADY_USED" }),
    );
    approach(next, second, 1);
    const after = interact(next, second.id);
    expect(after.players[1].resource).toBe(next.players[1].resource + 100);
    expect(objects(after, "obelisk").every((i) => i.used)).toBe(true);
  });
  it("cada viajero puede beber una vez y los PV completos no gastan el uso", () => {
    const game = start();
    const fountain = game.zones[0];
    approach(game, fountain);
    expect(() => interact(game, fountain.id)).toThrow(
      expect.objectContaining({ code: "HP_FULL" }),
    );
    expect(game.fountainUsed).toEqual([]);
    expect(game.actionUsed).toBe(false);
    game.players[0].hp -= 12;
    const next = interact(game, fountain.id);
    expect(next.players[0].hp).toBe(game.players[0].hp + 8);
    expect(next.fountainUsed).toEqual(["one"]);
    expect(next.actionUsed).toBe(true);
    next.actionUsed = false;
    expect(() => interact(next, fountain.id)).toThrow(
      expect.objectContaining({ code: "ALREADY_USED" }),
    );
    approach(next, fountain, 1);
    next.players[1].hp--;
    const after = interact(next, fountain.id);
    expect(after.players[1].hp).toBe(after.players[1].stats.maxHp);
    expect(after.fountainUsed).toEqual(["one", "two"]);
  });
  it("el altar recupera a cada caído con un PV en posiciones transitables distintas y se agota", () => {
    const game = start();
    const [altar] = objects(game, "reviver");
    approach(game, altar);
    expect(() => interact(game, altar.id)).toThrow(
      expect.objectContaining({ code: "NO_FALLEN_PLAYERS" }),
    );
    game.players[1].hp = game.players[2].hp = 0;
    const next = interact(game, altar.id);
    expect(next.actionUsed).toBe(true);
    expect(next.players.map((p) => p.hp)).toEqual([game.players[0].hp, 1, 1]);
    expect(() => validateStage(next, prototype)).not.toThrow();
    expect(new Set(next.players.map((p) => p.x + "," + p.y)).size).toBe(3);
    next.players[1].hp = 0;
    next.actionUsed = false;
    expect(() => interact(next, altar.id)).toThrow(
      expect.objectContaining({ code: "ALREADY_USED" }),
    );
  });
  it.each([1, 2, 3])(
    "la categoría %i de cofre usa una tirada inicial y se conserva al recargar",
    (category) => {
      const game = start();
      const chest = game.chests[0];
      approach(game, chest);
      const rolls: number[] = [];
      const next = interact(game, chest.id, (sides) => {
        rolls.push(sides);
        return sides === 3 ? category : 91;
      });
      expect(rolls).toEqual(category === 1 ? [3, 100] : [3]);
      expect(next.actionUsed).toBe(true);
      expect(next.chests[0].opened).toBe(true);
      expect(() => validateStage(next, prototype)).not.toThrow();
      if (category === 3) {
        const snake = next.enemies.at(-1)!;
        expect(snake).toMatchObject({
          id: game.id + ":" + chest.id + ":snake",
          archetypeId: "snake",
          awareness: { memory: { remaining: 2 } },
        });
        expect(next.chests[0].lootId).toBeUndefined();
        expect(moonSanctuary.terrain[snake.y][snake.x]).toBe("1");
      } else {
        const prize = next.items[next.chests[0].lootId!];
        expect(prize.ownerId).toBe("one");
        if (category === 1)
          expect(prize).toMatchObject({
            slot: "weapon",
            gear: { rarity: "legendary", set: { id: "warrior" } },
          });
        else expect(prize.definitionId).toBe("potion");
      }
      const reloaded = structuredClone(next);
      reloaded.actionUsed = false;
      expect(() => interact(reloaded, chest.id)).toThrow(
        expect.objectContaining({ code: "CHEST_LOCKED" }),
      );
      expect(reloaded.enemies).toEqual(next.enemies);
      expect(reloaded.items).toEqual(next.items);
    },
  );
});
