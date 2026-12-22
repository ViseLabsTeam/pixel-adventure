import { travelerName } from "../ui/party";
import type { GameView } from "@umbral/protocol";
import type { CameraMode } from "../ui/shared";
import type { EdgeMarker } from "./camera-controls";
import {
  BOARD_OFFSET,
  TILE_SIZE as T,
  cameraScrollRange,
  tileCenter,
  tileGroupCenter,
  nearbyGroupFocus,
  worldViewport,
  zoomForExtraTiles,
  type Point,
} from "./camera-geometry";

type BoardMap = Pick<GameView["map"], "minX" | "minY" | "width" | "height">;
type Hero = Pick<
  GameView["players"][number],
  "slot" | "id" | "classId" | "name" | "hp" | "crossed" | "x" | "y"
>;
export type Screen = { width: number; height: number; hud: number };
export type Frame = Point & { zoom: number };

const limit = (x: number, min: number, max: number) =>
  Math.max(min, Math.min(max, x));

export function boundedFrame(
  frame: Frame,
  screen: Screen,
  map: BoardMap,
  spawn: Point,
): Frame {
  const viewport = worldViewport(screen, frame.zoom);
  const range = cameraScrollRange(map, viewport, spawn);
  const halfX = viewport.width / 2;
  const halfY = viewport.height / 2;
  const inset = 1.5 * T;
  return {
    x: limit(frame.x, range.minX + halfX - inset, range.maxX + halfX + inset),
    y: limit(
      frame.y,
      range.minY + halfY - inset - screen.hud / frame.zoom,
      range.maxY + halfY + inset,
    ),
    zoom: frame.zoom,
  };
}

export function overviewFrame(map: BoardMap, screen: Screen): Frame {
  const { width, height, hud } = screen;
  const bottom = Math.min(88, height * 0.14);
  const zoom = Math.min(
    (width - 24) / ((map.width + 1) * T),
    (height - hud - bottom) / ((map.height + 1) * T),
  );
  const safeZoom = Math.max(0.01, zoom);
  return {
    x: BOARD_OFFSET + (map.minX + map.width / 2) * T,
    y:
      BOARD_OFFSET +
      (map.minY + map.height / 2) * T -
      (hud - bottom) / 2 / safeZoom,
    zoom: safeZoom,
  };
}

export function zoomAt(
  frame: Frame,
  screen: Screen,
  anchor: Point,
  factor: number,
  minZoom: number,
): Frame {
  const zoom = limit(frame.zoom * factor, minZoom, 2);
  const scale = 1 / frame.zoom - 1 / zoom;
  return {
    x: frame.x + (anchor.x - screen.width / 2) * scale,
    y: frame.y + (anchor.y - screen.height / 2) * scale,
    zoom,
  };
}

// La mesa usa centros en píxeles del mundo, incluso al cambiar el zoom.
// Se reserva espacio para cabezas, barras de vida y efectos alrededor del blanco.
export function shotFrame(
  points: readonly Point[],
  screen: Screen,
  relativeZoom: number,
): Frame {
  const center = tileGroupCenter(points) ?? { x: 0, y: 0 };
  const spanX = 2 * Math.max(0, ...points.map((p) => Math.abs(p.x - center.x)));
  const spanY = 2 * Math.max(0, ...points.map((p) => Math.abs(p.y - center.y)));
  const { width, height, hud } = screen;
  const bottom = Math.min(height * 0.14, 92);
  const zoom = Math.min(
    zoomForExtraTiles(screen) * relativeZoom,
    1.65,
    width / ((spanX + 3.2) * T),
    Math.max(1, height - hud - bottom) / ((spanY + 4) * T),
  );
  const world = tileCenter(center);
  return {
    x: world.x,
    y: world.y - (hud - bottom) / (2 * zoom) - 0.32 * T,
    zoom,
  };
}

export function exploreFrame(
  active: Point,
  players: readonly Point[],
  screen: Screen,
  mode: CameraMode,
  current?: Frame,
): Frame {
  const strategic = mode === "strategic";
  const base = zoomForExtraTiles(screen) * (strategic ? 0.77 : 1);
  const viewport = worldViewport(screen, base);
  // Un compañero lejano deja de influir gradualmente. El héroe activo
  // nunca pierde el margen de seguridad para ver sus próximos pasos.
  const radiusX = Math.max(2, (viewport.width / T) * 0.5 - 2);
  const radiusY = Math.max(
    3.5,
    ((screen.height - screen.hud) / base / T) * 0.5 - 1.2,
  );
  let separation = 0;
  const nearby = players.map((p) => {
    const dx = p.x - active.x,
      dy = p.y - active.y;
    const distance = Math.max(Math.abs(dx) / radiusX, Math.abs(dy) / radiusY);
    const weight = limit((2 - distance) / 0.75, 0, 1);
    separation = Math.max(separation, Math.min(1, distance) * weight);
    return { x: active.x + dx * weight, y: active.y + dy * weight };
  });
  const focus = nearbyGroupFocus(nearby, active, {
    width: 2 * (radiusX * 1.3 + 3) * T,
    height: 2 * (radiusY * 1.3 + 3) * T,
  });
  const frame = tileCenter(focus);
  const zoom = base * (1 - 0.24 * limit((separation - 0.65) / 0.35, 0, 1));
  if (!current) return { ...frame, zoom };
  const tolerance = (strategic ? 1.75 : 0.68) * T;
  return {
    x: limit(current.x, frame.x - tolerance, frame.x + tolerance),
    y: limit(current.y, frame.y - tolerance, frame.y + tolerance),
    zoom: Math.abs(zoom - current.zoom) < 0.012 ? current.zoom : zoom,
  };
}

export function edgeMarkers(
  players: readonly Hero[],
  frame: Frame,
  screen: Screen,
): EdgeMarker[] {
  const { width, height, hud } = screen;
  const markers: EdgeMarker[] = [];
  const margin = 26;
  const cx = width / 2,
    cy = height / 2;
  const top = hud + margin,
    bottom = height - margin;
  if (bottom < top || width < 2 * margin) return markers;
  for (const hero of players) {
    if (hero.hp <= 0 || hero.crossed) continue;
    const point = tileCenter(hero);
    const dx = (point.x - frame.x) * frame.zoom,
      dy = (point.y - frame.y) * frame.zoom;
    if (Math.abs(dx) <= cx && cy + dy >= hud && cy + dy <= height) continue;
    const scale = Math.min(
      (cx - margin) / Math.max(0.01, Math.abs(dx)),
      (dy < 0 ? Math.max(0, cy - top) : bottom - cy) /
        Math.max(0.01, Math.abs(dy)),
    );
    const x = limit(cx + dx * scale, margin, width - margin);
    const y = limit(cy + dy * scale, top, bottom);
    // Elegir un hueco del borde sin tapar los controles ni otras fichas.
    const candidates: Point[] = [];
    const offer = (a: number, b: number) => {
      if (a < margin || a > width - margin || b < top || b > bottom) return;
      if (
        a > width - (width <= 740 ? 158 : 224) &&
        b > height - (width <= 740 ? 221 : 166)
      )
        return;
      if (a < Math.min(463, width * 0.62) && b > height - 138) return;
      if (b < top + 62 && a > width - Math.min(470, width * 0.53)) return;
      if (markers.some((m) => Math.hypot(a - m.x, b - m.y) < 46)) return;
      candidates.push({ x: a, y: b });
    };
    for (let k = 0; k <= Math.max(4, players.length); k++) {
      for (const dir of [-1, 1]) {
        const offset = k * 48 * dir;
        offer(x + offset, top);
        offer(x + offset, bottom);
        offer(margin, y + offset);
        offer(width - margin, y + offset);
      }
    }
    const best = candidates.sort(
      (a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y),
    )[0] ?? { x, y };
    markers.push({
      id: hero.id,
      name: travelerName(hero, players.length),
      seat: players.length > 4 ? hero.slot + 1 : undefined,
      classId: hero.classId,
      x: Math.round(best.x),
      y: Math.round(best.y),
      angle: Math.atan2(dy, dx),
    });
  }
  return markers;
}
