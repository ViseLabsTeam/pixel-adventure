import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import type { GameView } from "@umbral/protocol";
import {
  renderScore,
  scoreRate,
  tableTheme,
  tableTension,
} from "./table-sound-music";

describe("partitura de la mesa", () => {
  it("sigue al viajero más herido y se calma al curarlo, incluso con seis jugadores", () => {
    const game = {
      status: "ACTIVE",
      stage: 1,
      dungeon: { room: 1 },
      players: Array.from({ length: 6 }, () => ({
        hp: 80,
        stats: { maxHp: 80 },
      })),
      enemies: [],
    } as unknown as GameView;
    for (const [hp, expected] of [
      [41, "steady"],
      [40, "wounded"],
      [21, "wounded"],
      [20, "critical"],
      [0, "critical"],
      [70, "steady"],
    ] as const) {
      game.players[5].hp = hp;
      expect(tableTension(game)).toBe(expected);
    }
    game.players[0].hp = 0;
    game.players[1].hp = 40;
    expect(tableTension(game)).toBe("critical");
    game.dungeon!.treasure = true;
    expect(tableTension(game)).toBe("steady");
    game.dungeon!.room = 3;
    game.dungeon!.treasure = false;
    game.bossIntroUntil = 1000;
    game.serverNow = 10;
    expect(tableTension(game)).toBe("steady");
    game.serverNow = 1000;
    expect(tableTension(game)).toBe("critical");
    game.paused = true;
    expect(tableTension(game)).toBe("steady");
    game.paused = false;
    delete game.dungeon;
    game.encounterMode = "EXPLORATION";
    expect(tableTension(game)).toBe("steady");
  });
  it("elige por zona y encuentro y detiene la música fuera de partida", () => {
    const game = {
      status: "ACTIVE",
      stage: 1,
      enemies: [],
      encounterMode: "EXPLORATION",
    } as unknown as GameView;
    expect(tableTheme(game)).toBe("courtyard");
    game.encounterMode = "COMBAT";
    expect(tableTheme(game)).toBe("ruins");
    game.stage = 2;
    expect(tableTheme(game)).toBe("tide");
    game.encounterMode = "EXPLORATION";
    expect(tableTheme(game)).toBe("sanctuary");
    game.encounterMode = "COMBAT";
    game.dungeon = { room: 3, treasure: false, claimed: [], ready: [] };
    expect(tableTheme(game)).toBe("eclipse");
    game.stage = 1;
    expect(tableTheme(game)).toBe("boss");
    game.dungeon.room = 2;
    expect(tableTheme(game)).toBe("ramparts");
    game.stage = 2;
    expect(tableTheme(game)).toBe("depths");
    game.dungeon.treasure = true;
    expect(tableTheme(game)).toBe("treasure");
    game.paused = true;
    expect(tableTheme(game)).toBeUndefined();
    game.paused = false;
    game.status = "LOST";
    expect(tableTheme(game)).toBeUndefined();
  });
  it("separa la entrada del jefe, el combate y la segunda fase", () => {
    for (const [stage, archetypeId, first, second] of [
      [1, "final-boss", "boss", "siege"],
      [2, "selene", "eclipse", "undertow"],
      [3, "varkhul", "obsidian", "inferno"],
      [3, "host", "wager", "debt"],
    ] as const) {
      const game = {
        status: "ACTIVE",
        stage,
        dungeon: { room: 3, finale: archetypeId === "host" },
        enemies: [{ archetypeId, hp: 51, maxHp: 100 }],
        bossIntroUntil: 5500,
        serverNow: 100,
      } as unknown as GameView;
      expect(tableTheme(game)).toBe("omen");
      game.serverNow = 5500;
      expect(tableTheme(game)).toBe(first);
      game.enemies[0].hp = 50;
      expect(tableTheme(game)).toBe(second);
      game.dungeon!.treasure = true;
      expect(tableTheme(game)).toBe("treasure");
    }
  });
  it("mezcla el inicio y los dieciocho bucles de mesa sin saturación ni saltos en la unión", () => {
    const hashes = new Set<string>();
    for (const theme of [
      "home",
      "courtyard",
      "ruins",
      "sanctuary",
      "tide",
      "boss",
      "depths",
      "ramparts",
      "eclipse",
      "treasure",
      "omen",
      "siege",
      "undertow",
      "mines",
      "foundry",
      "obsidian",
      "inferno",
      "wager",
      "debt",
    ] as const) {
      const pcm = renderScore(theme);
      expect(pcm.length).toBeGreaterThan(scoreRate * 12);
      const peak = pcm.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      expect(peak).toBeGreaterThan(0.1);
      expect(peak).toBeLessThan(0.95);
      expect(Math.abs(pcm[0] - pcm[pcm.length - 1])).toBeLessThan(0.04);
      hashes.add(createHash("sha256").update(pcm).digest("hex"));
      if (
        ["home", "courtyard", "sanctuary", "treasure", "omen"].includes(theme)
      )
        continue;
      const pulse = renderScore(theme, "pulse");
      const rush = renderScore(theme, "rush");
      for (const part of [pulse, rush]) {
        expect(part.length).toBe(pcm.length);
        expect(
          part.reduce((m, x) => Math.max(m, Math.abs(x)), 0),
        ).toBeGreaterThan(0.09);
        expect(Math.abs(part[0] - part[part.length - 1])).toBeLessThan(0.04);
      }
      const peakMix = pcm.reduce(
        (m, x, i) =>
          Math.max(
            m,
            Math.abs(x + pulse[i]),
            Math.abs(x * 0.85 + pulse[i] + rush[i]),
          ),
        0,
      );
      expect(peakMix, theme).toBeLessThan(1);
    }
    expect(hashes.size).toBe(19);
  });
});
