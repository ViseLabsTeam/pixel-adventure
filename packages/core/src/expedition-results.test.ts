import { it, expect } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  type Game,
} from "./index";
import { recordResults } from "./road";
import { addEvent } from "./combat";

function start() {
  let game = createGame("test", "ABC234", prototype);
  enableDungeon(game, prototype, 1);
  game = addPlayer(game, "a", "Alma", "warrior", prototype);
  game = addPlayer(game, "b", "Baltasar", "archer", prototype);
  return resolve(game, null, { type: "START" }, prototype, () => 1);
}
function rescue(game: Game) {
  return resolve(
    game,
    "a",
    { type: "REVIVE", targetId: "b" },
    prototype,
    () => 1,
  );
}
it("el auxilio registra a quien resucita, sin sumar al fallar ni al volver a leer la partida", () => {
  const g = start();
  expect(() => rescue(g)).toThrow();
  expect(g.players[0].battleStats).toMatchObject({
    revives: 0,
    counters: 0,
    wallsBroken: 0,
  });
  Object.assign(g.players[1], {
    hp: 0,
    x: g.players[0].x + 1,
    y: g.players[0].y,
  });
  const saved = JSON.parse(JSON.stringify(rescue(g))) as Game;
  expect(saved.players[0].battleStats).toMatchObject({
    revives: 1,
    healing: saved.players[1].hp,
  });
  expect(saved.players[1].battleStats?.revives).toBe(0);
  const next = resolve(saved, "a", { type: "END_TURN" }, prototype, () => 1);
  expect(next.players[0].battleStats?.revives).toBe(1);
});
it("agrega solo contraataques, rescates y muros resueltos de la nueva revisión", () => {
  const g = start();
  const legacy = g.players[0].battleStats!;
  delete legacy.counters;
  delete legacy.wallsBroken;
  addEvent(g, "COUNTER", "previamente registrado", undefined, { actorId: "a" });
  const next = structuredClone(g);
  for (const [kind, actorId, targetId] of [
    ["COUNTER", "a", "goblin"],
    ["COUNTER", "a", "archer"],
    ["WALL_BREAK", "b", undefined],
    ["REVIVE", "a", "b"],
    ["REVIVE", "b", "b"],
    ["RAISE_MINION", "elite", "goblin"],
  ]) {
    addEvent(next, kind!, kind!, undefined, { actorId, targetId });
  }
  recordResults(g, next);
  expect(next.players[0].battleStats).toMatchObject({
    counters: 2,
    revives: 1,
  });
  expect(next.players[0].battleStats?.wallsBroken).toBeUndefined();
  expect(next.players[1].battleStats).toMatchObject({
    counters: 0,
    revives: 0,
    wallsBroken: 1,
  });
  expect(legacy.counters).toBeUndefined();
});
