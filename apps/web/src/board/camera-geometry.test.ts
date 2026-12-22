import { describe, expect, it } from "vitest";
import { boundedFrame } from "./camera-framing";
import {
  TILE_SIZE,
  cameraScrollRange,
  centeredScroll,
  initialFocusTile,
  nearbyGroupFocus,
  tileCenter,
  worldViewport,
  zoomForExtraTiles,
} from "./camera-geometry";

const map = { minX: -21, minY: -21, width: 58, height: 70 };
const spawns = [
  { x: 9, y: -18 },
  { x: 12, y: -18 },
  { x: 9, y: -16 },
  { x: 12, y: -16 },
];

describe("cámara de la mesa", () => {
  it("muestra por lo menos seis casillas extra en ambos ejes al cambiar el tamaño", () => {
    for (const size of [
      { width: 1109, height: 900 },
      { width: 800, height: 1200 },
      { width: 400, height: 600 },
    ]) {
      const zoom = zoomForExtraTiles(size);
      const visible = worldViewport(size, zoom);
      expect(visible.width / TILE_SIZE).toBeGreaterThanOrEqual(
        size.width / TILE_SIZE + 6 - 1e-10,
      );
      expect(visible.height / TILE_SIZE).toBeGreaterThanOrEqual(
        size.height / TILE_SIZE + 6 - 1e-10,
      );
    }
  });

  it("centra las apariciones juntas y recupera la cámara en el jugador activo", () => {
    const players = spawns.slice(0, 3).map((spawn, slot) => ({
      ...spawn,
      id: `player-${slot}`,
      slot,
    }));
    const initial = initialFocusTile(players, spawns, "player-0", 1);
    expect(initial?.x).toBe(10.5);
    expect(initial?.y).toBe(-17);
    const moved = players.map((player) =>
      player.id === "player-1" ? { ...player, x: 16 } : player,
    );
    expect(initialFocusTile(moved, spawns, "player-1", 1)).toEqual(moved[1]);
    expect(initialFocusTile(players, spawns, "player-1", 2)).toEqual(
      players[1],
    );
  });

  it("permite centrar el respawn cercano al borde y sigue al activo hasta el límite", () => {
    const size = { width: 1109, height: 900 };
    const zoom = zoomForExtraTiles(size);
    const viewport = worldViewport(size, zoom);
    const focus = tileCenter({ x: 10.5, y: -17 });
    const centered = centeredScroll(focus, viewport);
    const phaserScroll = centeredScroll(focus, size);
    expect(phaserScroll.x + size.width / 2).toBeCloseTo(focus.x);
    expect(phaserScroll.y + size.height / 2).toBeCloseTo(focus.y);
    const range = cameraScrollRange(map, viewport, focus);
    expect(centered.x + viewport.width / 2).toBeCloseTo(focus.x);
    expect(centered.y + viewport.height / 2).toBeCloseTo(focus.y);
    expect(centered.y).toBeLessThan(map.minY * TILE_SIZE + 30);
    expect(centered.y).toBeGreaterThanOrEqual(range.minY);

    const screen = { ...size, hud: 100 };
    const follow = (x: number, y: number) =>
      boundedFrame({ ...tileCenter({ x, y }), zoom }, screen, map, focus);
    expect(follow(12, -16)).toEqual({ ...tileCenter({ x: 12, y: -16 }), zoom });
    const margin = 1.5 * TILE_SIZE;
    const edge = follow(60, 80);
    expect(edge.x).toBeCloseTo(range.maxX + viewport.width / 2 + margin);
    expect(edge.y).toBeCloseTo(range.maxY + viewport.height / 2 + margin);
    expect(follow(12, -50).y).toBeCloseTo(
      range.minY + viewport.height / 2 - margin - screen.hud / zoom,
    );
  });

  it("centra compañeros cercanos sin perder al activo por jugadores separados", () => {
    const active = { x: 10, y: 10 };
    expect(
      nearbyGroupFocus([active, { x: 14, y: 12 }, { x: -40, y: -40 }], active, {
        width: 1400,
        height: 1400,
      }),
    ).toEqual({ x: 12, y: 11 });
    expect(
      nearbyGroupFocus([{ x: -40, y: -40 }], active, {
        width: 1400,
        height: 1400,
      }),
    ).toEqual(active);
  });
});
