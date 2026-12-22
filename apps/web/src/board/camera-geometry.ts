export const TILE_SIZE = 70;
export const BOARD_OFFSET = 30;

export type Point = { x: number; y: number };
type Size = { width: number; height: number };
type ScrollRange = { minX: number; maxX: number; minY: number; maxY: number };

export function zoomForExtraTiles(viewport: Size, extraTiles = 6) {
  if (viewport.width <= 0 || viewport.height <= 0) return 1;
  return Math.min(
    viewport.width / (viewport.width + extraTiles * TILE_SIZE),
    viewport.height / (viewport.height + extraTiles * TILE_SIZE),
  );
}

export function worldViewport(viewport: Size, zoom: number): Size {
  return { width: viewport.width / zoom, height: viewport.height / zoom };
}

export function tileCenter(point: Point): Point {
  return {
    x: BOARD_OFFSET + (point.x + 0.5) * TILE_SIZE,
    y: BOARD_OFFSET + (point.y + 0.5) * TILE_SIZE,
  };
}

export function tileGroupCenter(points: readonly Point[]): Point | null {
  if (!points.length) return null;
  return {
    x:
      (Math.min(...points.map((p) => p.x)) +
        Math.max(...points.map((p) => p.x))) /
      2,
    y:
      (Math.min(...points.map((p) => p.y)) +
        Math.max(...points.map((p) => p.y))) /
      2,
  };
}

// Keep a separated active player visible while framing nearby companions with
// three tiles of context on each side.
export function nearbyGroupFocus(
  points: readonly Point[],
  active: Point,
  viewport: Size,
): Point {
  const radiusX = Math.max(0, viewport.width / TILE_SIZE / 2 - 3);
  const radiusY = Math.max(0, viewport.height / TILE_SIZE / 2 - 3);
  return (
    tileGroupCenter([
      active,
      ...points.filter(
        (point) =>
          Math.abs(point.x - active.x) <= radiusX &&
          Math.abs(point.y - active.y) <= radiusY,
      ),
    ]) ?? active
  );
}

export function initialFocusTile(
  players: readonly (Point & { id: string; slot: number })[],
  spawns: readonly Point[],
  activePlayerId: string | null,
  round: number,
): Point | null {
  if (!players.length) return null;
  if (
    round === 1 &&
    players.every((player) => {
      const spawn = spawns[player.slot];
      return spawn?.x === player.x && spawn.y === player.y;
    })
  )
    return tileGroupCenter(players);
  return players.find((player) => player.id === activePlayerId) ?? players[0];
}

export function centeredScroll(center: Point, viewport: Size): Point {
  return {
    x: center.x - viewport.width / 2,
    y: center.y - viewport.height / 2,
  };
}

export function cameraScrollRange(
  map: { minX: number; minY: number; width: number; height: number },
  viewport: Size,
  initialCenter: Point,
): ScrollRange {
  const initial = centeredScroll(initialCenter, viewport);
  const left = BOARD_OFFSET + map.minX * TILE_SIZE;
  const top = BOARD_OFFSET + map.minY * TILE_SIZE;
  const right = left + map.width * TILE_SIZE;
  const bottom = top + map.height * TILE_SIZE;
  return {
    minX: Math.min(left, initial.x),
    maxX: Math.max(right - viewport.width, initial.x),
    minY: Math.min(top, initial.y),
    maxY: Math.max(bottom - viewport.height, initial.y),
  };
}
