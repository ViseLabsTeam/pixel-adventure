import { moonSanctuary as map, moonSites } from "@umbral/content";
import { moonPath, type MoonPoint } from "./moon-path";

export type MoonPlace = (typeof moonSites)[number];

export function placeAt(point: MoonPoint) {
  return moonSites.find((site) => site.x === point.x && site.y === point.y);
}

// La fuente del fondo mide cinco por cuatro casillas y su losa está al sur.
// Tocar el estanque también debe abrir la ficha, sin permitir caminar sobre él.
export function mapPlaceAt(point: MoonPoint) {
  const site = placeAt(point);
  if (site) return site;
  const { x, y } = map.fountain;
  if (Math.abs(point.x - x) <= 2 && point.y < y && point.y >= y - 4)
    return placeAt(map.fountain);
}

export function visitFromSide(site: MoonPlace) {
  return site.kind === "chest" || site.kind === "obelisk";
}

// Ocultar enemigos nunca quita obstáculos ni altera la cuadrícula del catálogo.
export const openTerrain = map.terrain.map((row, y) =>
  Array.from(row, (value, x) => {
    const site = placeAt({ x, y });
    return site && visitFromSide(site) ? "0" : value;
  }).join(""),
);

export function visitRoute(
  terrain: readonly string[],
  from: MoonPoint,
  site: MoonPlace,
) {
  if (!visitFromSide(site)) return moonPath(terrain, from, site);
  const { x, y } = site;
  let best: MoonPoint[] | null = null;
  for (const point of [
    { x, y: y + 1 },
    { x: x - 1, y },
    { x: x + 1, y },
    { x, y: y - 1 },
  ]) {
    const path = moonPath(terrain, from, point);
    if (path && (!best || path.length < best.length)) best = path;
  }
  return best;
}
