import { expect, it } from "vitest";
import { newHostLine } from "./host-reaction";
import { mimicTiming } from "./mimic";

type Scene = Parameters<typeof newHostLine>[0];

function visit(revision: number): Scene {
  return {
    id: "expedition",
    stage: 1,
    revision,
    dungeon: { room: 1, treasure: true },
    roadStop: {
      kind: "mimic",
      deals: [],
      council: { kind: "wager", votes: [{ playerId: "a", accept: true }] },
    },
    players: [
      { id: "a", name: "Sol" },
      { id: "b", name: "Luna" },
    ],
  };
}

it("espera el cierre del Consejo y distingue la apuesta ganada de la perdida", () => {
  const before = visit(2),
    game = visit(3);
  const c = game.roadStop!.council!;
  c.votes.push({ playerId: "b", accept: true });
  expect(newHostLine(before, game)).toBeUndefined();
  c.result = "won";
  const win = newHostLine(before, game);
  expect(win?.source).toBe("council");
  c.result = "lost";
  expect(newHostLine(before, game)?.text).not.toBe(win?.text);
  c.votes[1].accept = false;
  c.result = "declined";
  expect(newHostLine(before, game)?.text).toMatch(/mitad/);
  c.votes[0].accept = false;
  expect(newHostLine(before, game)?.text).toMatch(/Ni un solo/);
});

it("omite recibos repetidos y cambios de sala o de partida", () => {
  const before = visit(4),
    game = visit(5);
  game.roadStop!.council!.result = "won";
  for (const previous of [
    game,
    { ...game, revision: 2 },
    { ...before, revision: 6 },
    { ...before, id: "another" },
    { ...before, stage: 2 as const },
    { ...before, dungeon: { room: 2 as const, treasure: true } },
  ]) {
    expect(newHostLine(previous, game)).toBeUndefined();
  }
});

it("espera el final de la escena del mimético y usa la marca de mordida", () => {
  const before = visit(2),
    game = visit(3);
  game.roadStop!.deals.push({
    playerId: "a",
    choice: "risk",
    result: "texto del recibo",
  });
  const prize = newHostLine(before, game);
  expect(prize).toMatchObject({ source: "deal", delay: mimicTiming.end });
  expect(prize?.text).toContain("Sol");
  expect(prize?.text).not.toContain("recibo");
  game.players[0].boon = "bite";
  expect(newHostLine(before, game)?.text).toContain("hambre");
  expect(newHostLine(game, { ...game, revision: 4 })).toBeUndefined();
});

it("prioriza la votación si se sincronizan varias acciones y anuncia solo reliquias ya confirmadas de esta sala", () => {
  const before = visit(2),
    game = visit(5);
  game.roadStop!.council!.result = "won";
  game.roadStop!.discovery = "crypt";
  game.players[1].charm = { kind: "stride", room: 1 };
  expect(newHostLine(before, game)?.source).toBe("council");
  before.roadStop!.council!.result = "won";
  expect(newHostLine(before, game)).toMatchObject({
    source: "charm",
    text: expect.stringContaining("Luna"),
  });
  delete game.roadStop!.discovery;
  expect(newHostLine(before, game)).toBeUndefined();
  game.roadStop!.discovery = "crypt";
  game.players[1].charm.room = 2;
  expect(newHostLine(before, game)).toBeUndefined();
});
