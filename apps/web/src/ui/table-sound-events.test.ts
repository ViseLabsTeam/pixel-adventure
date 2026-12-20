import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, it, expect } from "vitest";
import type { GameView } from "@umbral/protocol";
import { animationTimings } from "@umbral/content";
import ranges from "../../../../assets/audio/generated/actions.json";
import {
  attackAudio,
  boardAudio,
  resultSound,
  stepSound,
  transitionSound,
} from "./table-sound-events";

const classes = [
  "paladin",
  "warrior",
  "mage",
  "archer",
  "druid",
  "bard",
  "necromancer",
] as const;
const events = (...kinds: string[]) =>
  kinds.map((kind, i) => ({ kind, id: String(i), text: kind }));
const game = (revision: number, ...kinds: string[]) =>
  ({ id: "test", revision, events: events(...kinds) }) as GameView;
describe("sonidos de mesa", () => {
  it("cada paso y habilidad tiene su propio segmento dentro de la animación", () => {
    const names = new Set<string>();
    for (const actor of classes) {
      names.add(stepSound(actor));
      for (const action of ["basic", "special", "ultimate"] as const) {
        const ms = animationTimings[actor][action];
        const [charge, release] = attackAudio(actor, action, ms, false);
        expect(charge.at).toBeLessThan(release.at);
        expect(release.at).toBeLessThan(ms);
        expect(attackAudio(actor, action, ms, true)).toEqual([
          { sound: release.sound, at: 0 },
        ]);
        names.add(release.sound);
      }
    }
    expect(names.size).toBe(classes.length * 4);
  });
  it("cada especie tiene voz y los contraataques no cargan otro ataque", () => {
    const ids = [
      "goblin",
      "goblin-archer",
      "snake",
      "wisp",
      "sentinel",
      "final-boss",
      "selene",
      "moon-specter",
      "crystal-guardian",
      "abyss-siren",
      "cursed-willow",
      "ash-miner",
      "lava-imp",
      "iron-warden",
      "ember-smith",
      "varkhul",
    ];
    for (const id of ids)
      expect(attackAudio(id, "basic", 1100, false)[0].sound).toBe(id);
    expect(attackAudio("mage", "counter", 280, false)).toEqual([
      { sound: "counter", at: 0 },
    ]);
    expect(attackAudio("unknown", "basic", 1100, false)).toEqual([]);
  });
  it("agrupa áreas y entrega la subida de nivel después del resultado", () => {
    const list = events(
      "STATUS_DAMAGE",
      "STATUS_DAMAGE",
      "XP_GAINED",
      "LEVEL_UP",
      "LEVEL_UP",
    );
    expect(boardAudio(list, game(5))).toEqual(["ailment"]);
    expect(resultSound(list)).toBe("level");
    expect(
      boardAudio([{ ...events("HEAL")[0], source: "FOUNTAIN" }], game(5)),
    ).toEqual(["fountain"]);
    expect(boardAudio(events("HEAL", "POTION_BUFF"), game(5))).toEqual([
      "buff",
    ]);
  });
  it("reproduce únicamente transiciones nuevas de la campaña activa", () => {
    const next = game(8, "LOOT", "TREASURE");
    expect(transitionSound(undefined, next)).toBeUndefined();
    expect(transitionSound(game(5), next)).toBeUndefined();
    expect(transitionSound(game(7, "LOOT"), next)).toBe("treasure");
    const room = {
      ...game(9, "LOOT", "TREASURE", "TALENT_LEARNED"),
      dungeon: { room: 1 as const, treasure: true, ready: [], claimed: [] },
    };
    expect(transitionSound(next, room)).toBe("talent");
    expect(transitionSound(next, next)).toBeUndefined();
    expect(transitionSound({ ...next, revision: 7 }, next)).toBeUndefined();
    expect(transitionSound({ ...game(7), id: "old" }, next)).toBeUndefined();
  });
  it("anuncia al Anfitrión y sincroniza la salida de los naipes", () => {
    const previous = game(7, "LOOT");
    const next = {
      ...game(8, "ROOM_START"),
      stage: 3 as const,
      dungeon: {
        room: 3 as const,
        finale: true as const,
        claimed: [],
        ready: [],
        treasure: false,
      },
      bossIntroUntil: 5600,
      serverNow: 100,
    };
    expect(transitionSound(previous, next)).toBe("boss");
    expect(attackAudio("host", "basic", 940, false)).toEqual([
      { sound: "spellDraw", at: 0 },
      { sound: "pull", at: 410 },
    ]);
    expect(attackAudio("host", "ultimate", 940, true)).toEqual([
      { sound: "ailment", at: 0 },
    ]);
  });
  it("la llamada del jefe reemplaza el cambio de sala una sola vez", () => {
    const previous = game(7, "LOOT");
    for (const [stage, cue] of [
      [1, "crown-call"],
      [2, "tide-call"],
      [3, "anvil-call"],
    ] as const) {
      const next = {
        ...game(8, "ROOM_START"),
        stage,
        bossIntroUntil: 5600,
        serverNow: 100,
      };
      expect(transitionSound(previous, next)).toBe(cue);
      expect(transitionSound(next, next)).toBeUndefined();
      expect(transitionSound(undefined, next)).toBeUndefined();
    }
  });
  it("el índice cubre exactamente el WAV sin segmentos vacíos o idénticos", () => {
    const pcm = readFileSync(
      new URL(
        "../../../../assets/audio/generated/actions.wav",
        import.meta.url,
      ),
    );
    const rate = pcm.readUInt32LE(24);
    expect(rate).toBe(22050);
    let position = 44;
    const hashes = new Set<string>();
    for (const [offset, length] of Object.values(ranges)) {
      expect(44 + 2 * Math.round(offset * rate)).toBe(position);
      const next = position + 2 * Math.round(length * rate);
      const segment = pcm.subarray(position, next);
      expect(segment.some((n) => n !== 0)).toBe(true);
      hashes.add(createHash("sha256").update(segment).digest("hex"));
      position = next;
    }
    expect(position).toBe(pcm.length);
    expect(hashes.size).toBe(Object.keys(ranges).length);
  });
});
