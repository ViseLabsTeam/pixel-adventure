import { describe, it, expect } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  passiveState,
  resolve,
  validateStage,
  type Game,
  type Action,
} from "./index";

function begin(stage: 0 | 1 | 2) {
  let game = createGame("six", "ABC234", prototype);
  if (stage) enableDungeon(game, prototype, stage);
  const party = [
    "paladin",
    "mage",
    "warrior",
    "archer",
    "druid",
    "bard",
  ] as const;
  for (const [slot, cls] of party.entries()) {
    game = addPlayer(game, "id-" + slot, "Hero " + slot, cls, prototype);
  }
  return act(game, { type: "START" }, null);
}
function act(game: Game, action: Action, actor = game.activePlayerId) {
  return resolve(game, actor, action, prototype, (sides) =>
    sides === 20 ? 20 : 1,
  );
}
function formation(game: Game) {
  const cells = new Set(game.players.map((p) => p.x + "," + p.y));
  expect(cells.size).toBe(6);
  for (const other of [
    ...game.map.walls,
    ...game.chests,
    ...game.interactables,
    ...game.enemies,
  ]) {
    expect(cells.has(other.x + "," + other.y)).toBe(false);
  }
  validateStage(game, prototype);
}

describe("grupo de seis viajeros", () => {
  it.each([0, 1, 2] as const)(
    "respeta posiciones, iniciativa y equipo independiente en escenario %i",
    (stage) => {
      let game = begin(stage);
      formation(game);
      for (const p of game.players) {
        const gear = Object.values(game.items).filter(
          (item) => item.ownerId === p.id,
        );
        expect(gear).toHaveLength(prototype.starterItems[p.classId].length);
        expect(game.activePlayerId).toBe(p.id);
        game = act(game, { type: "END_TURN" });
      }
      expect(game.round).toBe(2);
      expect(game.activePlayerId).toBe("id-0");
    },
  );
  it("en un guardado anterior dos paladines mantienen su protección más fuerte", () => {
    const game = begin(1);
    [
      [1, 3],
      [1, 2],
      [0, 3],
      [1, 4],
      [2, 3],
      [2, 5],
    ].forEach(([x, y], slot) => Object.assign(game.players[slot], { x, y }));
    // Compatibilidad con la política anterior, que admitía dos paladines.
    const prior = createGame("legacy", "ABC234", prototype);
    enableDungeon(prior, prototype, 1);
    const second = addPlayer(prior, "id-4", "Hero 4", "paladin", prototype);
    for (const [id, item] of Object.entries(game.items))
      if (item.ownerId === "id-4") delete game.items[id];
    Object.assign(game.items, second.items);
    game.players[4] = { ...second.players[0], slot: 4, x: 2, y: 3 };
    game.players[0].resource = 100;
    expect(passiveState(game, game.players[0])).toMatchObject({
      kind: "paladin",
      allyIds: ["id-1", "id-2", "id-3", "id-4"],
    });
    const ward = act(game, { type: "CAST_PALADIN", ability: "special" });
    expect(ward.players.map((p) => p.consecratedBuff?.percent)).toEqual([
      75,
      25,
      25,
      25,
      25,
      undefined,
    ]);
    expect(ward.players[4].resource).toBe(game.players[4].resource);
    expect(ward.players[4].consecratedBuff?.sourcePlayerId).toBe(
      game.players[0].id,
    );
    let next = ward;
    for (let i = 0; i < 4; i++) next = act(next, { type: "END_TURN" });
    next.players[4].resource = 100;
    const both = act(next, { type: "CAST_PALADIN", ability: "special" });
    for (const slot of [0, 4]) {
      expect(both.players[slot].consecratedBuff).toMatchObject({
        percent: 75,
        sourcePlayerId: game.players[slot].id,
      });
    }
  });
  it("las nueve salas mantienen a seis héroes separados y cada recompensa ligada a su dueño", () => {
    let game = begin(1);
    for (let i = 0; i < 9; i++) {
      formation(game);
      const target = game.enemies[0];
      Object.assign(target, { hp: 1, x: 2, y: 3 });
      for (const enemy of game.enemies.slice(1)) enemy.hp = 0;
      game = act(game, { type: "ATTACK", targetId: target.id });
      game = act(game, { type: "ROLL_ATTACK_D6" });
      expect(game.dungeon?.treasure).toBe(true);
      for (const p of game.players) {
        if (!p.inventory.includes(null))
          game = act(
            game,
            { type: "DISCARD_ITEM", itemId: p.inventory[0]! },
            p.id,
          );
        game = act(game, { type: "OPEN_TREASURE", potion: null }, p.id);
        const id = p.id + ":treasure:" + game.stage + ":" + game.dungeon!.room;
        expect(game.items[id]).toMatchObject({
          ownerId: p.id,
          gear: { set: { id: p.classId } },
        });
        expect(Object.values(game.players[p.slot].equipment)).toContain(id);
      }
      expect(game.dungeon?.claimed).toHaveLength(6);
      for (const p of game.players) {
        expect(game.status).toBe("ACTIVE");
        expect(game.dungeon?.ready).toHaveLength(p.slot);
        game = act(game, { type: "READY_ROOM" }, p.id);
      }
      validateStage(game, prototype);
    }
    expect(game.status).toBe("WON");
    expect(game.dungeon?.ready).toHaveLength(6);
  });
});
