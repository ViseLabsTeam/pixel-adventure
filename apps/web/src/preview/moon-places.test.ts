import { expect, it } from "vitest";
import { moonSanctuary as map, moonSites } from "@umbral/content";
import { mapPlaceAt, openTerrain, placeAt, visitRoute } from "./moon-places";
import { guardedTerrain, watchers } from "./moon-watchers";
import { moonPath } from "./moon-path";

it("permite tocar el estanque y lleva al paladín a la losa del sur", () => {
  const { x, y } = map.fountain;
  const site = mapPlaceAt({ x, y: y - 2 })!;
  expect(site.kind).toBe("fountain");
  expect(guardedTerrain[y - 2][x]).toBe("0");
  expect(visitRoute(guardedTerrain, map.spawns[0], site)?.at(-1)).toEqual(
    map.fountain,
  );
  expect(mapPlaceAt({ x: x + 3, y: y - 2 })).toBeUndefined();
});

it.each([true, false])(
  "mantiene los obstáculos y permite visitar cada objeto con enemigos visibles %s",
  (visible) => {
    const terrain = visible ? guardedTerrain : openTerrain;
    for (const enemy of watchers)
      expect(terrain[enemy.y][enemy.x]).toBe(visible ? "0" : "1");
    for (const start of map.spawns) {
      expect(moonPath(terrain, start, map.exit)).not.toBeNull();
      expect(moonPath(terrain, start, map.fountain)).not.toBeNull();
      for (const site of moonSites) {
        const side = site.kind === "chest" || site.kind === "obelisk";
        expect(placeAt(site)).toBe(site);
        expect(terrain[site.y][site.x]).toBe(side ? "0" : "1");
        const route = visitRoute(terrain, start, site);
        expect(route, site.id).not.toBeNull();
        const end = route!.at(-1) ?? start;
        expect(Math.abs(end.x - site.x) + Math.abs(end.y - site.y)).toBe(
          side ? 1 : 0,
        );
        expect(route!.every(({ x, y }) => terrain[y][x] === "1")).toBe(true);
        expect(visitRoute(terrain, end, site)).toEqual([]);
      }
    }
  },
);

it("elige el lado más cercano y rechaza un cofre sin acceso cardinal", () => {
  const site = {
    ...moonSites.find((item) => item.kind === "chest")!,
    x: 2,
    y: 1,
  };
  const origin = { x: 0, y: 1 };
  expect(visitRoute(["11111", "11011", "11111"], origin, site)).toEqual([
    { x: 1, y: 1 },
  ]);
  expect(visitRoute(["11011", "10001", "11011"], origin, site)).toBeNull();
});
