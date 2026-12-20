import { expect, it } from "vitest";
import { prototype } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enableDungeon,
  resolve,
  validateStage,
  type Game,
} from "./index";
import { enableAbyss } from "./abyss";
import { prepareWave, dungeonAttackBonus, type Challenge } from "./dungeon";
import { assignBossVariant } from "./boss-variants";
import { beginPlan, validatePlan } from "./battle-plan";
import { enemyRole } from "./enemy-tactics";

const heroes = [
  "paladin",
  "warrior",
  "mage",
  "archer",
  "druid",
  "bard",
] as const;
const first = () => 1;
const invalid = expect.objectContaining({ code: "INCOMPATIBLE_SAVE" });

function start(size = 2, challenge: Challenge = "normal") {
  let g = createGame("waves", "ABC234", prototype);
  enableDungeon(g, prototype, 1, challenge);
  g.tactical = true;
  enableAbyss(g);
  for (const id of heroes.slice(0, size))
    g = addPlayer(g, id, id, id, prototype);
  validateStage(g, prototype);
  expect(g.enemies).toHaveLength(2);
  return resolve(g, null, { type: "START" }, prototype, first, 1);
}

function wave(g: Game, wave: number, hide = 0, fury = 0) {
  g.abyss!.wave = wave;
  g.abyss!.curses = {
    hide,
    fury,
    famine: Math.floor((wave - 1) / 10) - hide - fury,
  };
  prepareWave(g, prototype);
  assignBossVariant(g, first);
  beginPlan(g, first);
  validateStage(g, prototype);
  validatePlan(g, prototype);
}

it.each([2, 3, 4, 5, 6])(
  "las formaciones de %i viajeros dejan lugar para trampas incluso al llenar el tablero",
  (size) => {
    const g = start(size, "tontin");
    const all = Array.from({ length: 15 }, (_, i) => i + 1);
    for (const n of [...all, 25, 50, 75, ...all.map((n) => n + 135)]) {
      wave(g, n);
      const total = Math.min(30, size * 3 + Math.floor((n - 1) / 4)) + 2;
      expect(g.enemies).toHaveLength(total);
      expect(new Set(g.enemies.map((e) => e.id)).size).toBe(total);
      expect(g.enemies.every((e) => e.x >= 4)).toBe(true);
      expect(g.stage).toBe(1 + (Math.floor((n - 1) / 5) % 3));
      expect(g.dungeon!.room).toBe([1, 2, 1, 2, 3][(n - 1) % 5]);
      const bosses = g.enemies.filter((e) => enemyRole(e) === "boss");
      expect(bosses).toHaveLength(n % 5 === 0 ? 1 : 0);
      expect(g.dungeon!.variant).toBe(n % 5 === 0 ? "veil" : undefined);
    }
  },
);

it("la vida crece al cambiar de bioma y no se reinicia al salir de las Forjas", () => {
  const g = start();
  const hp: number[] = [];
  for (const n of [1, 6, 11, 16, 31, 106, 151]) {
    wave(g, n);
    hp.push(g.enemies[0].maxHp);
  }
  expect(hp).toEqual(
    hp.map((_value, i) => hp[0] + [0, 5, 10, 15, 30, 105, 150][i]),
  );
  expect(g.enemies.length).toBe(30);
  expect(dungeonAttackBonus(g, g.enemies[0])).toBe(30);
  wave(g, 21);
  const hpBase = g.enemies[0].maxHp;
  wave(g, 21, 2, 0);
  expect(g.enemies[0].maxHp).toBe(Math.round(hpBase * 1.4));
  wave(g, 21, 0, 2);
  expect(dungeonAttackBonus(g, g.enemies[0])).toBe(8);
});

it("los soberanos alternan sus poderes sin convertir en soberanos a la escolta o a los jefes comunes", () => {
  const g = start();
  wave(g, 10);
  expect(g.enemies[0].name).toContain("Selene");
  expect(dungeonAttackBonus(g, g.enemies[0])).toBe(1);
  wave(g, 25);
  const queen = g.enemies[0];
  expect(queen.name).toContain("Náyra");
  expect(queen.maxHp).toBe((100 + 24 * 5) * 1.25);
  expect(dungeonAttackBonus(g, queen)).toBe(4);
  g.enemies[1].hp = 0;
  expect(dungeonAttackBonus(g, queen)).toBe(5);
  for (const e of g.enemies.slice(1)) e.hp = 0;
  expect(dungeonAttackBonus(g, queen)).toBe(10);
  wave(g, 50);
  const king = g.enemies[0];
  expect(king.name).toContain("Gorr");
  expect(dungeonAttackBonus(g, king)).toBe(15);
  expect(dungeonAttackBonus(g, g.enemies[1])).toBe(9);
  for (const e of g.enemies.slice(2)) e.hp = 0;
  expect(dungeonAttackBonus(g, king)).toBe(10);
  wave(g, 75);
  const lord = g.enemies[0];
  expect(lord.name).toContain("Azrak");
  expect(dungeonAttackBonus(g, lord)).toBe(14);
  g.round = 12;
  expect(dungeonAttackBonus(g, lord)).toBe(20);
  wave(g, 100);
  expect(g.enemies[0].name).toBe(queen.name);
});

it("rechaza guardar un soberano impostor, un refuerzo con PV alterados y un bioma ajeno", () => {
  const g = start();
  wave(g, 25);
  const saved = structuredClone(g);
  validateStage(saved, prototype);
  saved.enemies[0].name = "Selene";
  expect(() => validateStage(saved, prototype)).toThrow(invalid);
  const inflated = structuredClone(g);
  inflated.enemies.at(-1)!.maxHp++;
  expect(() => validateStage(inflated, prototype)).toThrow(invalid);
  g.stage = 1;
  expect(() => validateStage(g, prototype)).toThrow(invalid);
});
