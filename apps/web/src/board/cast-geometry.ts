import { TILE_SIZE } from "./camera-geometry";

type Point = { x: number; y: number };

export function castGeometry(
  hero: string,
  size: number,
  from: Point,
  target: Point,
  path: Point[] = [],
) {
  const relative = (p: Point) => ({ x: p.x - from.x, y: p.y - from.y });
  // Bound GPU allocations even if a malformed event contains distant cells.
  const inRange = (p: Point) =>
    Math.max(Math.abs(p.x), Math.abs(p.y)) <= TILE_SIZE * 12;
  const points = path.map(relative);
  const route = points.every(inRange) ? points : [];
  const destination = relative(target);
  const end =
    (hero === "warrior" || hero === "archer") && route.length
      ? route[route.length - 1]
      : destination;
  if (!inRange(end)) return;
  // The chain can bend back past the caster, so include every intermediate
  // point on both sides of the canvas origin, plus the radius of the burst.
  const extent = (axis: "x" | "y") =>
    Math.max(
      size,
      2 *
        (112 +
          Math.max(
            Math.abs(end[axis]),
            ...route.map((p) => Math.abs(p[axis])),
          )),
    );
  return { end, route, width: extent("x"), height: extent("y") };
}
