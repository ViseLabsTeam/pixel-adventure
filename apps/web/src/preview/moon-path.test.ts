import { describe, expect, it } from "vitest";
import { moonSanctuary as map } from "@umbral/content";
import { moonPath, type MoonPoint } from "./moon-path";

const origin = { x: 0, y: 0 };

function verifySteps(
  terrain: readonly string[],
  from: MoonPoint,
  to: MoonPoint,
  length: number,
) {
  const path = moonPath(terrain, from, to);
  expect(path).toHaveLength(length);
  expect(path!.at(-1)).toEqual(to);
  expect(path).not.toContainEqual(from);
  let previous = from;
  for (const { x, y } of path!) {
    expect(terrain[y]?.[x]).toBe("1");
    expect(Math.abs(x - previous.x) + Math.abs(y - previous.y)).toBe(1);
    previous = { x, y };
  }
}

describe("rutas del visor del segundo mapa", () => {
  it("encuentra rutas desde cada aparición a la fuente y a la salida del santuario", () => {
    for (const [index, start] of map.spawns.entries()) {
      verifySteps(
        map.terrain,
        start,
        map.fountain,
        [20, 20, 21, 21, 23, 23][index],
      );
      verifySteps(
        map.terrain,
        start,
        map.exit,
        [42, 42, 43, 43, 45, 45][index],
      );
    }
  });
  it("devuelve pasos cardinales sin el origen y con el destino, incluso en el borde", () => {
    expect(moonPath(["111"], origin, { x: 2, y: 0 })).toEqual([
      { x: 1, y: 0 },
      { x: 2, y: 0 },
    ]);
    expect(moonPath(["1"], origin, origin)).toEqual([]);
    expect(moonPath(["0"], origin, origin)).toBeNull();
  });

  it("elige el camino más corto y permite volver sin cambiar el mapa ni los puntos", () => {
    const terrain = Object.freeze([
      "1111111",
      "1000001",
      "1110111",
      "1010101",
      "1111111",
    ]);
    const from = Object.freeze({ x: 2, y: 2 });
    const to = Object.freeze({ x: 4, y: 2 });
    // La vuelta de arriba obliga a retroceder dos casillas a cada lado.
    verifySteps(terrain, from, to, 6);
    verifySteps(terrain, to, from, 6);
    expect(moonPath(terrain, from, to)).toEqual(moonPath(terrain, from, to));
  });

  it("no cruza muros ni se cuela entre esquinas diagonales", () => {
    expect(moonPath(["10", "01"], origin, { x: 1, y: 1 })).toBeNull();
    expect(
      moonPath(["11011", "11011", "11011"], origin, { x: 4, y: 2 }),
    ).toBeNull();
  });

  it.each([
    { x: -1, y: 0 },
    { x: 0, y: -1 },
    { x: 3, y: 0 },
    { x: 0, y: 2 },
    { x: 0.5, y: 0 },
    { x: 0, y: 0.5 },
    { x: Number.NaN, y: 0 },
    { x: 0, y: Infinity },
    { x: 1, y: 1 },
  ])("rechaza la casilla inválida %j en ambos sentidos", (point) => {
    const terrain = ["111", "101"];
    expect(moonPath(terrain, origin, point)).toBeNull();
    expect(moonPath(terrain, point, origin)).toBeNull();
  });

  it.each([
    { terrain: [] },
    { terrain: [""] },
    { terrain: ["11", "1"] },
    { terrain: ["1", "11"] },
    { terrain: ["11", "1x"] },
  ])(
    "rechaza un terreno mal formado incluso sin desplazamiento %j",
    ({ terrain }) => {
      expect(moonPath(terrain, origin, origin)).toBeNull();
    },
  );
});
