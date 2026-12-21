import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Preferences } from "../ui/shared";
import { TableCamera, type CameraUI } from "./table-camera";
import { tileCenter } from "./camera-geometry";
import { attackShots, type ShotInput } from "./camera-shots";
import { shotFrame, overviewFrame } from "./camera-framing";

const from = { x: 19, y: 23 };
const boss = { id: "selene", x: 25, y: 23, hp: 40 };
const cast: ShotInput = {
  actor: "archer",
  ability: "ultimate",
  from,
  targets: [boss],
  path: [boss],
  duration: 8050,
  hit: true,
};
afterEach(() => vi.unstubAllGlobals());

function setup(
  cameraMode: Preferences["cameraMode"] = "dynamic",
  reducedMotion = false,
) {
  const preferences: Preferences = {
    cameraMode,
    reducedMotion,
    grid: true,
    sound: false,
    tableSound: false,
    homeMusic: false,
    volume: 0.3,
  };
  const game = {
    map: { minX: 0, minY: 0, width: 43, height: 51 },
    players: [{ ...from, id: "ada", classId: "archer", hp: 30, name: "Ada" }],
    activePlayerId: "ada",
    enemies: [boss],
  } as unknown as GameView;
  const screen = { width: 1200, height: 800, hud: 100 };
  const host = { dataset: {} } as HTMLElement;
  vi.stubGlobal("getComputedStyle", (node: HTMLElement) => ({
    getPropertyValue: (key: string) =>
      node === host && key === "--table-hud-height" ? screen.hud + "px" : "",
  }));
  const camera = {
    width: screen.width,
    height: screen.height,
    setZoom: vi.fn(),
    setScroll: vi.fn(),
  };
  const notify = vi.fn<(state: CameraUI) => void>();
  const table = new TableCamera(
    camera as unknown as Phaser.Cameras.Scene2D.Camera,
    host,
    game,
    preferences,
    tileCenter(from),
    notify,
  );
  table.sync(game, preferences, 0, false);
  const frame = () => {
    const [x, y] = camera.setScroll.mock.calls.at(-1)!;
    return {
      x: x + camera.width / 2,
      y: y + camera.height / 2,
      zoom: camera.setZoom.mock.calls.at(-1)![0],
    };
  };
  const rotate = () => {
    camera.width = screen.width = 420;
    camera.height = screen.height = 900;
    screen.hud = 145;
    table.resize();
  };
  const tick = (ms: number) => {
    for (let t = 0; t < ms; t += 10) table.tick(Math.min(10, ms - t));
  };
  return {
    game,
    preferences,
    screen,
    data: host.dataset,
    notify,
    table,
    frame,
    rotate,
    tick,
  };
}

describe("ciclo de cámara de la mesa", () => {
  it("se acerca al jefe sólo durante la entrada y vuelve al grupo", () => {
    const { table, tick, frame, data } = setup();
    table.introduce(5500);
    tick(1600);
    expect(data.cameraFocus).toBe("phase");
    expect(frame().x).toBe(tileCenter(boss).x);
    tick(3900);
    expect(data.cameraFocus).toBe("party");
    expect(frame().x).toBeLessThan(tileCenter(boss).x);
  });
  it("respeta el movimiento reducido durante la entrada", () => {
    const { table, tick, frame } = setup("dynamic", true);
    const start = frame();
    table.introduce(5500);
    tick(2100);
    expect(frame()).toEqual(start);
  });
  it("al terminar un ataque recupera al nuevo jugador activo sin adelantar el cambio de turno al plano", () => {
    const { table, tick, frame, game, preferences, data } = setup();
    table.attack(cast);
    tick(400);
    const attack = frame();
    const incoming = {
      ...game.players[0],
      id: "bea",
      name: "Bea",
      x: 12,
      y: 26,
    };
    const updated = {
      ...game,
      players: [{ ...game.players[0], hp: 0 }, incoming],
      activePlayerId: incoming.id,
    };
    table.sync(updated, preferences, 300, false);
    tick(600);
    expect(data.cameraFocus).toBe("attack");
    expect(frame()).toEqual(attack);
    table.finish();
    tick(500);
    expect(data.cameraFocus).toBe("party");
    expect(frame()).toMatchObject(tileCenter(incoming));
  });
  it("al rotar conserva el plano dinámico único hasta que el tablero avisa el fin del ataque", () => {
    const { table, rotate, tick, frame, screen, data } = setup();
    const [shot] = attackShots(cast, false);
    table.attack(cast);
    tick(500);
    rotate();
    tick(400);
    expect(data.cameraFocus).toBe("attack");
    const reflow = shotFrame(shot.points, screen, shot.zoom);
    expect(frame().x).toBeCloseTo(reflow.x);
    expect(frame().y).toBeCloseTo(reflow.y);
    expect(frame().zoom).toBeCloseTo(reflow.zoom);
    table.finish();
    tick(500);
    expect(data.cameraFocus).toBe("party");
    expect(frame()).toMatchObject(tileCenter(from));
  });
  it("un arrastre cancela los planos pendientes y los pulsos hasta volver al seguimiento", () => {
    const { table, tick, frame, game, preferences, data, notify } =
      setup("cinematic");
    table.attack(cast);
    tick(6550);
    table.manual(1.2, undefined, { x: 150, y: -60 });
    const manual = frame();
    expect(notify).toHaveBeenLastCalledWith(
      expect.objectContaining({ view: "manual" }),
    );
    const moved = { ...game, players: [{ ...game.players[0], x: 14 }] };
    table.sync(moved, preferences, 400, true);
    table.attack(cast);
    table.finish();
    tick(8500);
    expect(data.cameraView).toBe("manual");
    expect(frame()).toEqual(manual);
    table.center();
    tick(500);
    expect(data.cameraView).toBe("auto");
    expect(frame()).toMatchObject(tileCenter(moved.players[0]));
  });
  it("mantiene la vista de mapa al rotar e ignora ataques hasta salir de ella", () => {
    const { table, tick, frame, screen, rotate, game, data } = setup();
    table.overview();
    tick(600);
    rotate();
    table.attack(cast);
    table.finish();
    tick(500);
    expect(data.cameraView).toBe("overview");
    expect(frame()).toEqual(overviewFrame(game.map, screen));
    table.overview();
    tick(500);
    expect(data.cameraView).toBe("auto");
    expect(frame()).toMatchObject(tileCenter(from));
  });
  it("tras LUNAR_PHASE enfoca a Selene y regresa sin esperar otra actualización", () => {
    const { table, game, preferences, tick, data, frame } = setup("cinematic");
    table.sync(game, preferences, 0, true);
    table.attack(cast);
    table.finish();
    tick(450);
    expect(data.cameraFocus).toBe("phase");
    expect(frame().x).toBeCloseTo(tileCenter(boss).x);
    tick(1100);
    expect(data.cameraFocus).toBe("party");
    expect(frame()).toMatchObject(tileCenter(from));
  });
  it("el siguiente ataque interrumpe el primer plano de LUNAR_PHASE sin que su temporizador recupere al grupo", () => {
    const { table, game, preferences, tick, data, frame, screen } =
      setup("cinematic");
    table.sync(game, preferences, 0, true);
    table.finish();
    tick(400);
    expect(data.cameraFocus).toBe("phase");
    const next = {
      ...cast,
      actor: "mage",
      duration: 3000,
      from: boss,
      targets: [from],
      path: [],
    };
    table.attack(next);
    tick(20);
    expect(data.cameraFocus).toBe("attack");
    tick(1100);
    const [shot] = attackShots(next, true);
    const target = shotFrame(shot.points, screen, shot.zoom);
    expect(frame().x).toBeCloseTo(target.x);
    expect(frame().zoom).toBeCloseTo(target.zoom);
    table.finish();
    tick(500);
    expect(data.cameraFocus).toBe("party");
    expect(frame()).toMatchObject(tileCenter(from));
  });
  it("activar movimiento reducido corta una secuencia, evita cambios de fase y sigue al viajero sin interpolar", () => {
    const { table, game, preferences, frame, tick, data } = setup("cinematic");
    const normal = frame();
    table.attack(cast);
    tick(6500);
    expect(frame()).not.toEqual(normal);
    const reduced = { ...preferences, reducedMotion: true };
    table.sync(game, reduced, 0, true);
    table.tick(1);
    expect(frame()).toEqual(normal);
    table.attack(cast);
    table.finish();
    tick(400);
    expect(data.cameraFocus).toBe("party");
    expect(frame()).toEqual(normal);
    const moved = { ...game, players: [{ ...game.players[0], x: 25 }] };
    table.sync(moved, reduced, 800, false);
    table.tick(1);
    const immediate = frame();
    expect(immediate.x).toBeGreaterThan(normal.x + 300);
    tick(1000);
    expect(frame()).toEqual(immediate);
  });
  it("en modo estratégico evita el reencuadre si el ataque completo ya se ve", () => {
    const { table, tick, frame, data } = setup("strategic");
    const normal = frame();
    table.attack(cast);
    tick(900);
    expect(data.cameraFocus).toBe("party");
    expect(frame()).toEqual(normal);
  });
});
