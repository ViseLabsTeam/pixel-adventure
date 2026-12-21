import type Phaser from "phaser";
import { describe, expect, it, vi } from "vitest";
import { archerIdle, prepareArcher } from "./archer-art";

describe("orientación del reposo del goblin arquero", () => {
  it.each([
    ["walkUp", "idleUp"],
    ["basicUp", "idleUp"],
    ["idleUp", "idleUp"],
    ["walkDown", "idleDown"],
    ["basicDown", "idleDown"],
    ["idleDown", "idleDown"],
    ["walk", "idle"],
    ["basic", "idle"],
    ["idle", "idle"],
  ])("conserva la dirección de %s al pasar a %s", (action, idle) => {
    expect(archerIdle(action)).toBe(idle);
  });

  it("usa el reposo lateral ante una acción desconocida o vacía", () => {
    expect(archerIdle("unknown")).toBe("idle");
    expect(archerIdle("")).toBe("idle");
  });
});

it("reserva espacio para la flecha del tiro hacia arriba sin recortarla", () => {
  class Sheet {
    width = 7 * 256;
    height = 256;
  }
  const basicUp = { delays: [100, 100, 200, 60, 90, 100, 100] };
  const createCanvas = vi.fn(
    (_key: string, _width: number, _height: number) => null,
  );
  const scene = {
    cache: { json: { get: () => ({ basicUp }) } },
    textures: {
      exists: () => true,
      get: () => ({ getSourceImage: () => new Sheet() }),
      createCanvas,
    },
  } as unknown as Phaser.Scene;
  vi.stubGlobal("HTMLImageElement", Sheet);
  try {
    prepareArcher(scene);
    const [, width, height] = createCanvas.mock.calls[0];
    // La punta de la primera pose está 94 px por encima del centro del actor.
    expect(height / 2).toBeGreaterThanOrEqual(94);
    expect(width).toBe(height * basicUp.delays.length);
  } finally {
    vi.unstubAllGlobals();
  }
});
