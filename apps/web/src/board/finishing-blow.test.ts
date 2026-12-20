import { describe, expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import { animationTimings } from "@umbral/content";
import { attackShots, contactFrame } from "./camera-shots";
import { criticalTime, drawExecution, isExecution } from "./finishing-blow";

describe("cámara lenta de los críticos", () => {
  it("respeta el reloj normal sin crítico y fuera de la ventana de impacto", () => {
    for (const ms of [0, 1400, 1990, 2000, 2010, 2600, 4000]) {
      expect(criticalTime(ms, 4000)).toBe(ms);
      if (Math.abs(ms - 2000) >= 600)
        expect(criticalTime(ms, 4000, 2000)).toBe(ms);
    }
  });

  it.each([
    ["warrior", "ultimate"],
    ["mage", "basic"],
    ["paladin", "ultimate"],
    ["archer", "basic"],
    ["archer", "ultimate"],
    ["druid", "basic"],
    ["bard", "special"],
    ["necromancer", "ultimate"],
    ["selene", "basic"],
    ["host", "basic"],
  ] as const)(
    "mantiene sincronizado el golpe de %s con el plano de %s",
    (actor, ability) => {
      const duration =
        actor === "selene" || actor === "host"
          ? 1100
          : animationTimings[actor][ability];
      const contact = contactFrame(actor, ability) * duration;
      const shots = attackShots(
        {
          actor,
          ability,
          duration,
          hit: true,
          from: { x: 2, y: 3 },
          targets: [{ x: 3, y: 3 }],
          path: [],
        },
        true,
      );
      expect(shots.some((s) => s.shake && s.at === Math.round(contact))).toBe(
        true,
      );
      const frame = (ms: number) => criticalTime(ms, duration, contact);
      expect(frame(0)).toBe(0);
      expect(frame(contact)).toBe(contact);
      expect(frame(duration)).toBe(duration);
      expect(frame(contact + 16) - frame(contact - 16)).toBeLessThan(16);
      const frames = Array.from({ length: 201 }, (_, i) =>
        frame((i * duration) / 200),
      );
      expect(frames.every((t, i) => !i || t > frames[i - 1])).toBe(true);
    },
  );

  it("frena un proyectil que llega al último cuadro sin retrasar la estela", () => {
    const duration = animationTimings.wisp.basic;
    const end = contactFrame("wisp", "basic") * duration;
    expect(end).toBe(duration);
    expect(criticalTime(end - 16, duration, end)).toBeGreaterThan(end - 16);
    expect(criticalTime(end, duration, end)).toBe(end);
    expect(criticalTime(end + 100, duration, end)).toBe(end + 100);
  });
});

const strike: GameView["events"][number] = {
  id: "hit",
  kind: "ATTACK",
  text: "",
  actorId: "hero",
  targetId: "enemy",
  amount: 8,
};

// Registramos únicamente los píxeles visibles de cada cuadro.
function brush() {
  const pixels: { x: number; color: number }[] = [];
  let color = 0,
    alpha = 0;
  const g = {
    clear() {
      pixels.length = 0;
      return this;
    },
    fillStyle(c: number, a: number) {
      color = c;
      alpha = a;
      return this;
    },
    fillRect(x: number) {
      if (alpha > 0) pixels.push({ x, color });
      return this;
    },
  };
  return { pixels, g: g as unknown as Parameters<typeof drawExecution>[0] };
}

describe("ejecución en la casilla del enemigo", () => {
  it("requiere una baja directa, también por contraataque", () => {
    expect(isExecution(strike, true, 8, 0)).toBe(true);
    expect(isExecution({ ...strike, kind: "COUNTER" }, true, 4, 0)).toBe(true);
    expect(isExecution(strike, false, 8, 0)).toBe(false);
    expect(isExecution(strike, true, 8, 1)).toBe(false);
    expect(isExecution(strike, true, 0, 0)).toBe(false);
    expect(isExecution(strike, true, 9, 0)).toBe(false);
    for (const kind of ["STATUS_DAMAGE", "ENEMY", "MISS"] as const)
      expect(isExecution({ ...strike, kind }, true, 8, 0)).toBe(false);
  });

  it("invierte el corte con el atacante y distingue los críticos", () => {
    const left = brush(),
      right = brush(),
      critical = brush();
    drawExecution(left.g, 0.16, -1, false);
    drawExecution(right.g, 0.16, 1, false);
    drawExecution(critical.g, 0.16, 1, true);
    expect(right.pixels.length).toBeGreaterThan(0);
    expect(left.pixels.every((p) => p.x > 0)).toBe(true);
    expect(right.pixels.every((p) => p.x < 0)).toBe(true);
    expect(critical.pixels).not.toEqual(right.pixels);
  });

  it("desvanece una sola vez al enemigo y limpia las brasas al terminar", () => {
    const { pixels, g } = brush();
    expect(drawExecution(g, 0, 1, true)).toBe(1);
    expect(pixels).toHaveLength(0);
    const alpha = drawExecution(g, 0.6, 1, true);
    expect(alpha).toBeGreaterThan(0);
    expect(alpha).toBeLessThan(1);
    expect(drawExecution(g, 0.9, 1, true)).toBe(0);
    expect(pixels.length).toBeGreaterThan(0);
    expect(drawExecution(g, 1, 1, true)).toBe(0);
    expect(pixels).toHaveLength(0);
  });
});
