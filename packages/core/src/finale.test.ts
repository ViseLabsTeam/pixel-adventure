import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateStage,
  type Game,
  type Action,
} from "./index";
import { dangerTiles, resolveHazards } from "./dungeon-tactics";
import { strongAttack } from "./combat-wheel";

function play(g: Game, action: Action, id = g.activePlayerId, time = 1000) {
  const next = resolve(
    g,
    id,
    action,
    prototype,
    (n) => (n === 20 ? 20 : 1),
    time,
  );
  validateStage(next, prototype);
  return next;
}
function forge(count = 2) {
  let g = createGame("epilogue", "ABC234", prototype);
  g.mode = "ONLINE";
  enableDungeon(g, prototype, 1, "normal");
  for (const hero of (
    ["mage", "warrior", "bard", "archer", "druid", "paladin"] as const
  ).slice(0, count))
    g = addPlayer(g, hero, hero, hero, prototype);
  g = play(g, { type: "START" });
  for (let i = 0; i < 9; i++) {
    g = win(g);
    for (const p of g.players) {
      if (!p.inventory.includes(null))
        g = play(g, { type: "DISCARD_ITEM", itemId: p.inventory[0]! }, p.id);
      g = play(g, { type: "OPEN_TREASURE", potion: null }, p.id);
      g = play(g, { type: "READY_ROOM" }, p.id);
    }
  }
  return g;
}
function win(g: Game) {
  const target = g.enemies[0];
  Object.assign(target, { x: 2, y: 3, hp: 1 });
  for (const other of g.enemies.slice(1)) other.hp = 0;
  const rolled = play(g, { type: "ATTACK", targetId: target.id });
  return play(
    rolled,
    { type: "STOP_WHEEL" },
    rolled.activePlayerId,
    rolled.wheel!.startsAt,
  );
}

it.each([2, 6])(
  "duelo del Anfitrión y revancha para %i sin repetir botín",
  (count) => {
    const saved = forge(count);
    expect(saved.status).toBe("WON");
    expect(() => play(saved, { type: "HOST_DUEL" }, "mage")).toThrow(
      /Solo la mesa/,
    );
    const game = play(saved, { type: "HOST_DUEL" });
    expect(game.items).toEqual(saved.items);
    expect(game.enemies[0]).toMatchObject({
      id: "host",
      maxHp: count === 2 ? 260 : 676,
    });
    expect(game.dungeon?.finale).toBe(true);
    expect(() => play(game, { type: "REMATCH" }, null)).toThrow();
    expect(() => play(game, { type: "HOST_DUEL" }, null)).toThrow();
    const done = win(game);
    expect(done.status).toBe("WON");
    expect(done.dungeon?.treasure).toBe(false);
    expect(done.items).toEqual(saved.items);
    expect(() => play(done, { type: "HOST_DUEL" })).toThrow();
    expect(() => play(done, { type: "REMATCH" }, "mage")).toThrow();
    const lobby = play(done, { type: "REMATCH" });
    expect(lobby).toMatchObject({
      id: done.id,
      mode: "ONLINE",
      status: "LOBBY",
      revision: done.revision + 1,
      stage: 1,
      dungeon: { challenge: "normal", room: 1 },
    });
    expect(lobby.players.map((p) => p.id)).toEqual(
      done.players.map((p) => p.id),
    );
    expect(lobby.events.map((e) => e.kind)).toEqual(["REMATCH"]);
    expect(
      lobby.players.every(
        (p) => p.progress?.xp === 0 && !p.battleStats && p.hp === p.stats.maxHp,
      ),
    ).toBe(true);
    expect(Object.keys(lobby.items).some((k) => k.includes(":treasure:"))).toBe(
      false,
    );
    expect(play(lobby, { type: "START" }).status).toBe("ACTIVE");
  },
);
it("alterna el paño, cobra solo la vida perdida y valida la identidad del jefe", () => {
  const g = play(forge(), { type: "HOST_DUEL" });
  const boss = g.enemies[0];
  for (const enemy of g.enemies.slice(1)) enemy.hp = 0;
  expect(dangerTiles(g)).toContainEqual({ x: 4, y: 3 });
  expect(dangerTiles(g)).not.toContainEqual({ x: 5, y: 3 });
  g.round = 2;
  expect(dangerTiles(g)).toContainEqual({ x: 5, y: 3 });
  Object.assign(g.players[0], { x: 5, y: 3, hp: 2 });
  Object.assign(g.players[1], { x: 7, y: 3 });
  const before = g.players[1].hp;
  boss.hp = 130;
  expect(strongAttack(boss)).toBe(true);
  resolveHazards(g);
  expect(boss.hp).toBe(137);
  expect(g.players[1].hp).toBe(before - 5);
  delete g.dungeon!.finale;
  expect(() => validateStage(g, prototype)).toThrow();
});
