import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import type { GameView } from "@umbral/protocol";
import { renderScore, scoreRate, tableTheme } from "./table-sound-music";

describe("partitura de la mesa", () => {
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
  it("mezcla dieciocho bucles diferentes sin saturación ni saltos en la unión", () => {
    const hashes = new Set<string>();
    for (const theme of [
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
    }
    expect(hashes.size).toBe(18);
  });
});
