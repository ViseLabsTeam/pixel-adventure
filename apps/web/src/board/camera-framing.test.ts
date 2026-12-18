import { describe, expect, it } from "vitest";
import { BOARD_OFFSET, TILE_SIZE, tileCenter } from "./camera-geometry";
import {
  overviewFrame,
  exploreFrame,
  shotFrame,
  zoomAt,
  edgeMarkers,
  type Screen,
  type Frame,
} from "./camera-framing";

const screens = [
  { width: 1440, height: 900, hud: 126 },
  { width: 720, height: 300, hud: 88 },
  { width: 390, height: 844, hud: 152 },
];
const desktop = screens[0];
const origin = { x: 9, y: -18 };
type Point = { x: number; y: number };
function visible(point: Point, frame: Frame, screen: Screen) {
  const x = screen.width / 2 + (point.x - frame.x) * frame.zoom;
  const y = screen.height / 2 + (point.y - frame.y) * frame.zoom;
  expect(x).toBeGreaterThan(0);
  expect(x).toBeLessThan(screen.width);
  expect(y).toBeGreaterThan(screen.hud);
  expect(y).toBeLessThan(screen.height);
}
describe("encuadre y seguimiento", () => {
  it.each(screens)(
    "muestra ambas esquinas completas de cada mapa fuera del panel con $width × $height",
    (screen) => {
      for (const map of [
        { minX: -12, minY: -19, width: 48, height: 67 },
        { minX: 0, minY: 0, width: 43, height: 51 },
      ]) {
        const frame = overviewFrame(map, screen);
        expect(frame.zoom).toBeGreaterThan(0);
        for (const corner of [0, 1]) {
          visible(
            {
              x: BOARD_OFFSET + (map.minX + corner * map.width) * TILE_SIZE,
              y: BOARD_OFFSET + (map.minY + corner * map.height) * TILE_SIZE,
            },
            frame,
            screen,
          );
        }
      }
    },
  );
  it.each(screens)(
    "mantiene todo el ataque visible con blancos separados a $width × $height",
    (screen) => {
      const points = [origin, { x: 15, y: -18 }, { x: 11, y: -12 }];
      const shot = shotFrame(points, screen, 2);
      for (const point of points) visible(tileCenter(point), shot, screen);
      expect(shot.zoom).toBeLessThan(shotFrame([origin], screen, 2).zoom);
    },
  );
  it("centra el grupo cercano, se aleja al separarse y deja de perseguir al compañero distante", () => {
    const track = (x: number) =>
      exploreFrame(origin, [origin, { ...origin, x }], desktop, "dynamic");
    const nearby = track(12);
    expect(nearby).toMatchObject(tileCenter({ x: 10.5, y: -18 }));
    expect(track(22).zoom).toBeLessThan(nearby.zoom);
    expect(track(90)).toEqual(track(9));
    expect(
      exploreFrame(origin, [origin], desktop, "strategic").zoom,
    ).toBeLessThan(nearby.zoom);
  });
  it("absorbe el movimiento pequeño y sigue un paso antes en modo dinámico que en estratégico", () => {
    for (const mode of ["dynamic", "strategic"] as const) {
      const frame = exploreFrame(origin, [origin], desktop, mode);
      const follow = (steps: number) =>
        exploreFrame(
          { ...origin, x: origin.x + steps },
          [],
          desktop,
          mode,
          frame,
        );
      expect(follow(0.5)).toEqual(frame);
      if (mode === "strategic") expect(follow(1)).toEqual(frame);
      else expect(follow(1).x).toBeGreaterThan(frame.x);
      expect(follow(3).x).toBeGreaterThan(frame.x);
      expect(follow(3).y).toBe(frame.y);
    }
  });
  it.each([
    [0.01, 0.2],
    [1.5, 1.2],
    [9, 2],
  ])(
    "el zoom por %d mantiene el mundo bajo el cursor al aplicar los límites",
    (factor, expected) => {
      const frame = { ...tileCenter(origin), zoom: 0.8 };
      const anchor = { x: 211, y: 679 };
      const next = zoomAt(frame, desktop, anchor, factor, 0.2);
      expect(next.zoom).toBeCloseTo(expected);
      for (const [axis, span] of [
        ["x", "width"],
        ["y", "height"],
      ] as const) {
        const underMouse = (f: Frame) =>
          f[axis] + (anchor[axis] - desktop[span] / 2) / f.zoom;
        expect(underMouse(next)).toBeCloseTo(underMouse(frame), 8);
      }
    },
  );
  it("separa e identifica a seis viajeros fuera de campo", () => {
    const players = Array.from({ length: 6 }, (_, i) => ({
      id: String(i),
      slot: i,
      name: "Sol",
      hp: 10,
      classId: "mage" as const,
      ...origin,
      x: 50 + i,
    }));
    const markers = edgeMarkers(
      players,
      { ...tileCenter(origin), zoom: 0.9 },
      desktop,
    );
    expect(markers.map((m) => m.seat)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(new Set(markers.map((m) => [m.x, m.y].join(","))).size).toBe(6);
  });
  it("marca solo los viajeros vivos fuera de vista y separa las fichas del mismo borde", () => {
    const hero = {
      id: "a",
      slot: 0,
      name: "Ada",
      hp: 12,
      classId: "mage" as const,
      ...origin,
    };
    const far = { ...hero, id: "b", x: 50 };
    const players = [
      hero,
      far,
      { ...far, id: "c", x: 51 },
      { ...far, id: "d", hp: 0 },
      { ...far, id: "e", crossed: true as const },
    ];
    const markers = edgeMarkers(
      players,
      { ...tileCenter(origin), zoom: 0.9 },
      desktop,
    );
    expect(markers.map((m) => m.id).sort()).toEqual(["b", "c"]);
    for (const marker of markers) {
      expect(marker.angle).toBeCloseTo(0);
      expect(marker.x).toBeGreaterThan(desktop.width * 0.9);
      expect(marker.x).toBeLessThan(desktop.width);
      expect(marker.y).toBeGreaterThan(desktop.hud);
      expect(marker.y).toBeLessThan(desktop.height - 170);
    }
    expect(Math.abs(markers[0].y - markers[1].y)).toBeGreaterThan(40);
  });
});
