import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import plan from "../moon-sanctuary.json";
import { moonSanctuary as map, moonEnemies, moonSites } from "./public";
import { prototype } from "./prototype";

type Point = { x: number; y: number };
const key = ({ x, y }: Point) => x + "," + y;
const open = ({ x, y }: Point) => map.terrain[y]?.[x] === "1";

function reachable(start: Point, allow: (p: Point) => boolean = () => true) {
  const seen = new Set<string>();
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const point = queue[i];
    const id = key(point);
    if (seen.has(id) || !open(point) || !allow(point)) continue;
    seen.add(id);
    const { x, y } = point;
    queue.push(
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 },
    );
  }
  return seen;
}

describe("segundo mapa del visor", () => {
  it("los puntos de interés coinciden con la partida y no tapan apariciones ni otros objetos", () => {
    const { chests, interactables, zones } = prototype.sanctuary;
    expect(chests).toHaveLength(5);
    expect(chests.every((chest) => !chest.opened)).toBe(true);
    expect(interactables).toHaveLength(7);
    expect(interactables.map((i) => i.kind).sort()).toEqual([
      "lotus",
      "lotus",
      "lotus",
      "lotus",
      "obelisk",
      "obelisk",
      "reviver",
    ]);
    expect(interactables.every((item) => !item.used)).toBe(true);
    expect(zones).toHaveLength(1);
    expect(zones[0]).toMatchObject({ kind: "fountain", ...map.fountain });
    const all = [
      ...chests.map((c) => ({ ...c, kind: "chest" })),
      ...interactables,
      ...zones,
    ];
    expect(moonSites).toHaveLength(all.length);
    const occupied = new Set(
      [...map.spawns, ...moonEnemies, map.exit].map(key),
    );
    const ids = new Set<string>();
    for (const site of moonSites) {
      const { id, x, y, kind } = site;
      expect(site.name.trim()).not.toBe("");
      expect(site.description.trim()).not.toBe("");
      expect(all.find((entry) => entry.id === id)).toMatchObject({
        x,
        y,
        kind,
      });
      expect(ids.has(id)).toBe(false);
      expect(occupied.has(key(site))).toBe(false);
      if (kind === "obelisk") expect(plan.grid[y][x]).toBe("o");
      else expect(open(site)).toBe(true);
      occupied.add(key(site));
      ids.add(id);
    }
  });
  it("permite ir del sur al norte y usar cada objeto sin pisar agua, obstáculos ni cofres", () => {
    const blocked = new Set(prototype.sanctuary.chests.map(key));
    const visited = reachable(
      map.spawns[0],
      (point) => !blocked.has(key(point)),
    );
    for (const point of [...map.spawns, map.exit, map.fountain])
      expect(visited.has(key(point))).toBe(true);
    for (const { x, y, id } of moonSites) {
      const neighbors = [
        { x: x + 1, y },
        { x: x - 1, y },
        { x, y: y - 1 },
        { x, y: y + 1 },
      ];
      expect(
        neighbors.some((p) => visited.has(key(p))),
        id,
      ).toBe(true);
    }
  });
  it("mantiene una cuadrícula rectangular de 43 × 51 casillas binarias", () => {
    expect(map.name.trim()).not.toBe("");
    expect(map).toMatchObject({ width: 43, height: 51, tileSize: 32 });
    expect(map.terrain).toHaveLength(map.height);
    for (const row of map.terrain) {
      expect(row).toHaveLength(map.width);
      expect(row).toMatch(/^[01]+$/);
    }
  });

  it("respeta los obstáculos, puentes y escaleras del plano utilizado para pintar el fondo", () => {
    const tiles: Record<string, string> = {
      "~": "0",
      "#": "0",
      o: "0",
      ".": "1",
      "+": "1",
      "=": "1",
      "*": "1",
    };
    expect(map.terrain).toEqual(
      plan.grid.map((row) => Array.from(row, (cell) => tiles[cell]).join("")),
    );
  });

  it("el PNG publicado ocupa exactamente la cuadrícula", async () => {
    expect(map.image).toBe("/assets/mapas/generated/moon-sanctuary.png");
    const file = fileURLToPath(
      new URL("../../.." + map.image, import.meta.url),
    );
    const png = sharp(file);
    expect(await png.metadata()).toMatchObject({
      format: "png",
      width: map.width * map.tileSize,
      height: map.height * map.tileSize,
    });
    // Forzar decodificación completa para detectar archivos truncados.
    await png.resize(1, 1).raw().toBuffer();
  });

  it("conecta origen, fuente, salida y todo el suelo por pasos cardinales", () => {
    expect(map.spawns).toHaveLength(6);
    expect(new Set(map.spawns.map(key)).size).toBe(6);
    const walkable = map.terrain.join("").replaceAll("0", "").length;
    const reached = reachable(map.spawns[0]);
    for (const point of [...map.spawns, map.fountain, map.exit]) {
      expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
      expect(open(point)).toBe(true);
      expect(reached.has(key(point))).toBe(true);
    }
    expect(reached.size).toBe(walkable);
  });

  // La fila 17 cruza los tres accesos al norte. Cerrar los otros dos
  // distingue un paso completo de una plataforma que termina en el agua.
  it.each([
    ["oeste", 5, 7],
    ["central", 19, 23],
    ["este", 36, 37],
  ] as const)(
    "permite llegar a la salida por el paso %s con los demás cerrados",
    (_, west, east) => {
      const reached = reachable(
        map.spawns[0],
        ({ x, y }) => y !== 17 || (x >= west && x <= east),
      );
      expect(reached.has(key(map.exit))).toBe(true);
    },
  );
});
