import { expect, it } from "vitest";
import type { Game } from "@umbral/core";
import type { Auth } from "../application/campaigns.js";
import { MapSignals } from "./map-signals.js";

const auth: Auth = {
  campaignId: "mesa",
  tokenHash: "test",
  role: "PLAYER",
  playerId: "viajero",
};
const intent = { kind: "target", since: 12, x: 5, y: 3 };
function fixture() {
  return {
    revision: 13,
    status: "ACTIVE",
    plan: { since: 12, step: "position", traps: [{ x: 1, y: 1 }] },
    map: { minX: 0, minY: 0, width: 9, height: 7, walls: [{ x: 2, y: 3 }] },
    players: [{ id: "viajero", hp: 10 }],
    enemies: [{ x: 5, y: 3, hp: 1 }],
  } as Game;
}

it("solo acepta una señal temporal por control autorizado sin modificar el turno", () => {
  const game = fixture();
  const signals = new MapSignals();
  for (const bad of [
    null,
    { ...intent, playerId: "otro" },
    { ...intent, kind: "trap" },
    { ...intent, x: 11 },
    { ...intent, y: 1.5 },
    { ...intent, expiresAt: 1000000 },
  ])
    expect(signals.request("a", auth, bad, 0)).toBe(false);
  expect(
    signals.request("a", { ...auth, role: "COORDINATOR" }, intent, 0),
  ).toBe(false);
  expect(signals.request("a", auth, intent, 0)).toBe(true);
  expect(signals.request("a", auth, intent, 999)).toBe(false);
  expect(signals.authorized(game, [], 5)).toEqual([]);
  expect(signals.authorized(game, ["a"], 5)).toEqual([
    { ...intent, playerId: auth.playerId, expiresAt: 7000 },
  ]);
  const danger = { kind: "danger", x: 1, y: 1, since: 12 };
  expect(signals.request("a", auth, danger, 1000)).toBe(true);
  expect(signals.authorized(game, ["a"], 7999)).toEqual([
    { ...danger, playerId: auth.playerId, expiresAt: 8000 },
  ]);
  expect(signals.authorized(game, ["a"], 8000)).toEqual([]);
  expect(game).toEqual(fixture());
});

it("descarta señales en muros, fuera del campo, sin enemigo o de otra fase", () => {
  for (const change of [
    { kind: "rally", x: 2 },
    { x: 8 },
    { x: 9, kind: "danger" },
    { since: 11 },
  ]) {
    const signals = new MapSignals();
    expect(signals.request("a", auth, { ...intent, ...change }, 0)).toBe(true);
    expect(signals.authorized(fixture(), ["a"], 5)).toEqual([]);
  }
});

it("limpia la marca al salir, caer, pausar, morir el enemigo o comenzar la resolución", () => {
  for (const change of ["leave", "ko", "pause", "kill", "resolve"]) {
    const game = fixture();
    const signals = new MapSignals();
    signals.request("a", auth, intent, 0);
    expect(signals.authorized(game, ["a"], 1)).toHaveLength(1);
    if (change === "leave") signals.remove("a");
    if (change === "ko") game.players[0].hp = 0;
    if (change === "pause") game.pausedAt = 1;
    if (change === "kill") game.enemies[0].hp = 0;
    if (change === "resolve") game.plan!.step = "resolve";
    expect(signals.authorized(game, ["a"], 2)).toEqual([]);
    expect(signals.authorized(fixture(), ["a"], 3)).toEqual([]);
  }
});
