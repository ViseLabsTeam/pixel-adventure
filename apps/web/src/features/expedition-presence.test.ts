import { describe, it, expect } from "vitest";
import { checkAbsence } from "./expedition-presence";
import { controlCue } from "./use-control-haptics";
import { trainingWheel } from "./training-wheel";
const game = {
  id: "demo",
  activePlayerId: "archer",
  status: "ACTIVE",
  round: 2,
  dungeon: {
    room: 1,
    treasure: false,
    claimed: [] as string[],
    ready: [] as string[],
  },
  revision: 4,
  paused: false,
  storageError: false,
  turnDeadlineAt: 10000,
  serverNow: 500,
  actionUsed: false,
  animationPending: false,
} as const;
const memory = { acknowledged: [] as string[] };
const wheel = trainingWheel(
  { kind: "dodge", room: 1, distance: 1, strong: false },
  0,
);

describe("Pausa ante desconexiones", () => {
  it("registra la reconexión en el tesoro para poder pausar en la siguiente fase", () => {
    const paused = checkAbsence(memory, ["a"], { ...game, paused: true }, true);
    const vault = { ...game, turnDeadlineAt: null };
    const back = checkAbsence(paused.memory, [], vault, true);
    const disconnected = checkAbsence(back.memory, ["a"], vault, true);
    expect(disconnected.pause).toBe(false);
    expect(
      checkAbsence(disconnected.memory, ["a"], { ...game, revision: 9 }, false)
        .pause,
    ).toBe(true);
  });
  it("espera al reloj, la animación y los comandos previos", () => {
    expect(checkAbsence(memory, ["a"], game, true).pause).toBe(false);
    for (const patch of [
      { animationPending: true },
      { turnDeadlineAt: null },
      { turnDeadlineAt: 400 },
      { storageError: true },
    ]) {
      expect(
        checkAbsence(memory, ["a"], { ...game, ...patch }, false).pause,
      ).toBe(false);
    }
    expect(
      checkAbsence(
        memory,
        ["a"],
        { ...game, turnDeadlineAt: null, wheel },
        false,
      ).pause,
    ).toBe(true);
  });
  it("evita duplicados y permite reanudar aunque falte un jugador", () => {
    const first = checkAbsence(memory, ["a"], game, false);
    expect(first.pause).toBe(true);
    expect(checkAbsence(first.memory, ["a"], game, false).pause).toBe(false);
    const paused = checkAbsence(
      first.memory,
      ["a"],
      { ...game, paused: true },
      false,
    );
    expect(paused.pause).toBe(false);
    const resumed = checkAbsence(
      paused.memory,
      ["a"],
      { ...game, revision: 6 },
      false,
    );
    expect(resumed.pause).toBe(false);
    expect(checkAbsence(resumed.memory, ["a", "b"], game, false).pause).toBe(
      true,
    );
    const returned = checkAbsence(resumed.memory, [], game, false);
    expect(returned.pause).toBe(false);
    expect(checkAbsence(returned.memory, ["a"], game, false).pause).toBe(true);
  });
});

describe("Avisos del control", () => {
  it("distingue turnos y esquives propios sin repetir una ruleta reanudada", () => {
    const turn = controlCue(game, "archer", false);
    expect(turn?.pattern).toEqual([100]);
    expect(controlCue({ ...game, round: 3 }, "archer", false)?.key).not.toBe(
      turn?.key,
    );
    const dodge = controlCue({ ...game, wheel }, "archer", false);
    expect(dodge?.pattern).toEqual([55, 50, 110]);
    expect(
      controlCue(
        { ...game, wheel: { ...wheel, startsAt: 2000, endsAt: 7500 } },
        "archer",
        false,
      )?.key,
    ).toBe(dodge?.key);
    expect(
      controlCue(
        { ...game, wheel: { ...wheel, enemyId: "otro" } },
        "archer",
        false,
      )?.key,
    ).not.toBe(dodge?.key);
    expect(controlCue({ ...game, wheel }, "otro", false)).toBeUndefined();
    expect(
      controlCue({ ...game, paused: true }, "archer", false),
    ).toBeUndefined();
    expect(controlCue(game, "archer", true)).toBeUndefined();
    expect(
      controlCue(
        { ...game, wheel: { ...wheel, kind: "attack" } },
        "archer",
        false,
      ),
    ).toBeUndefined();
  });
});
