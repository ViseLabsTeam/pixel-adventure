import { describe, expect, it } from "vitest";
import { attackShots, type ShotInput } from "./camera-shots";

const cast: ShotInput = {
  actor: "mage",
  ability: "ultimate",
  duration: 3151,
  hit: true,
  from: { x: 8, y: -2 },
  targets: [
    { x: 9, y: -2 },
    { x: 11, y: -2 },
    { x: 12, y: -3 },
  ],
  path: [
    { x: 10, y: -2 },
    { x: 12, y: -2 },
  ],
};
const actors = [
  "mage",
  "paladin",
  "warrior",
  "archer",
  "goblin",
  "goblin-archer",
  "wisp",
  "sentinel",
  "snake",
  "final-boss",
  "moon-specter",
  "crystal-guardian",
  "abyss-siren",
  "cursed-willow",
  "selene",
];
const allPoints = [cast.from, ...cast.targets, ...cast.path];

describe("planos de ataque", () => {
  it.each(actors)(
    "encuadra el ataque completo de %s en un solo plano dinámico sin vibración",
    (actor) => {
      const shots = attackShots({ ...cast, actor }, false);
      expect(shots).toHaveLength(1);
      expect(shots[0].at).toBe(0);
      expect(shots[0].points).toEqual(expect.arrayContaining(allPoints));
      expect(shots[0].shake ?? 0).toBe(0);
    },
  );
  it.each(actors)(
    "los planos de %s caben en el clip, sin solaparse, y un fallo no hace vibrar la mesa",
    (actor) => {
      for (const ability of ["basic", "special", "ultimate"]) {
        const input = { ...cast, actor, ability, hit: false };
        const shots = attackShots(input, true);
        expect(shots.length).toBeGreaterThan(1);
        expect(shots[0].at).toBe(0);
        expect(shots.flatMap((s) => s.points)).toEqual(
          expect.arrayContaining(allPoints),
        );
        let end = 0;
        for (const shot of shots) {
          expect(shot.at).toBeGreaterThanOrEqual(end);
          expect(shot.duration).toBeGreaterThan(0);
          expect(shot.zoom).toBeGreaterThan(0);
          expect(shot.shake ?? 0).toBe(0);
          expect(shot.points.length).toBeGreaterThan(0);
          end = shot.at + shot.duration;
          expect(end).toBeLessThanOrEqual(input.duration);
        }
      }
    },
  );
  it.each([
    { actor: "warrior", duration: 7760, impact: 0.55 },
    { actor: "archer", duration: 8050, impact: 0.81 },
    { actor: "mage", duration: 3151, impact: 0.78 },
    { actor: "selene", duration: 1100, impact: 720 / 1100 },
  ])(
    "sincroniza el impacto de $actor con su animación",
    ({ actor, duration, impact }) => {
      const shots = attackShots({ ...cast, actor, duration }, true);
      const strike = shots.find((s) => s.shake);
      expect(strike?.at).toBe(Math.round(impact * duration));
      expect(strike?.points).toEqual(expect.arrayContaining(cast.targets));
    },
  );
  it("reserva espacio para las dos ondas de Juicio sin sacudir el escudo del especial", () => {
    const paladin = {
      ...cast,
      actor: "paladin",
      targets: [],
      path: [],
      duration: 5000,
    };
    const shots = attackShots(paladin, true);
    for (const t of [0.536, 0.664]) {
      const pulse = shots.find(
        (s) => s.at === Math.round(t * paladin.duration),
      );
      expect(pulse?.shake).toBeGreaterThan(0);
      expect(
        pulse?.points.some((p) => p.x < cast.from.x && p.y < cast.from.y),
      ).toBe(true);
      expect(
        pulse?.points.some((p) => p.x > cast.from.x && p.y > cast.from.y),
      ).toBe(true);
    }
    expect(
      attackShots({ ...paladin, ability: "special" }, true).some(
        (s) => s.shake,
      ),
    ).toBe(false);
  });
  it("descarta duraciones inválidas y evita cortes para animaciones muy breves", () => {
    for (const duration of [-1, 0, NaN, Infinity])
      expect(attackShots({ ...cast, duration }, true)).toEqual([]);
    const short = attackShots({ ...cast, duration: 300 }, true);
    expect(short).toHaveLength(1);
    expect(short[0].shake ?? 0).toBe(0);
    expect(short[0].points).toEqual(expect.arrayContaining(allPoints));
  });
});
