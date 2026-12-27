import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { wheelSchema } from "@umbral/protocol";
import { Training, PracticeButtons } from "./training";
import { CombatWheel } from "./combat-wheel";
import { practiceFeedback, trainingWheel } from "./training-wheel";

describe("Práctica sin campaña", () => {
  it("entra a ambos ejercicios sin crear una mesa", () => {
    const links = renderToStaticMarkup(<PracticeButtons />);
    expect(links).toContain("Cómo jugar");
    expect(links).toContain("Entrenar ruletas");
    const show = (mode: "guide" | "practice") =>
      renderToStaticMarkup(
        <Training mode={mode} onClose={() => {}} onTrain={() => {}} />,
      );
    const guide = show("guide");
    expect(guide).toContain("I · Posición");
    expect(guide).toContain("20 s para ubicarte y otros 20 s para atacar");
    expect(guide).toContain("D1 · 4 pasos");
    expect(guide).toContain("Reservó C1");
    expect(guide).not.toContain("Tirar movimiento D6");
    expect(show("practice")).toContain("Distancia en casillas");
    expect(show("practice")).toContain("23% verde");
  });
  it.each([
    [1, 1400, 1100],
    [2, 1100, 960],
    [3, 900, 880],
  ] as const)("tiempos y porcentajes de fase %i", (room, attack, dodge) => {
    for (const distance of [1, 2, 3] as const) {
      const base = { room, distance, strong: false };
      const arrow = trainingWheel({ ...base, kind: "attack" }, 999);
      const escape = trainingWheel({ ...base, kind: "dodge" }, 0);
      for (const w of [arrow, escape]) {
        expect(wheelSchema.safeParse(w).success).toBe(true);
        expect(w.endsAt - w.startsAt).toBe(5500);
        expect(w.startsAt).toBe(750);
      }
      expect(arrow.periodMs).toBe(attack);
      expect(arrow.chance).toBe([29, 26, 23][distance - 1]);
      expect(arrow.counterChance).toBeUndefined();
      expect(escape.periodMs).toBe(dodge - (distance === 1 ? 70 : 0));
      expect(escape.chance).toBe(distance === 1 ? 11 : 16);
      expect(escape.counterChance).toBe(distance === 1 ? 4 : 5);
      const strong = trainingWheel({ ...base, strong: true, kind: "dodge" }, 0);
      expect(strong.chance).toBe(escape.chance - (room === 3 ? 4 : 0));
      expect(strong.counterChance).toBe(Math.round(strong.chance / 3));
    }
  });
  it("evalúa la vuelta visible, incluso el borde del verde y el vencimiento", () => {
    const wheel = trainingWheel(
      { room: 1, distance: 3, kind: "attack", strong: false },
      500,
    );
    const result = (ms?: number) => practiceFeedback(wheel, ms).message;
    expect(result(699)).toBe("Fuera del verde");
    expect(result(700)).toBe("¡Impacto!");
    expect(result(1021)).toBe("¡Impacto!");
    expect(result(1022)).toBe("Fuera del verde");
    expect(result(5500)).toBe("Tiempo agotado");
    expect(result()).toBe("Tiempo agotado");
    expect(practiceFeedback({ ...wheel, kind: "dodge" }, 700).message).toBe(
      "¡Esquive!",
    );
  });
  it("distingue esquivar de contraatacar en el centro del arco defensivo", () => {
    const w = trainingWheel(
      { room: 3, distance: 1, kind: "dodge", strong: true },
      0,
    );
    expect(w).toMatchObject({ chance: 7, counterChance: 2, periodMs: 810 });
    expect(practiceFeedback(w, 20).message).toBe("¡Esquive!");
    expect(practiceFeedback(w, 21).message).toBe("¡Contraataque!");
    expect(practiceFeedback(w, 36).message).toBe("¡Contraataque!");
    expect(practiceFeedback(w, 37).message).toBe("¡Esquive!");
    expect(practiceFeedback(w, 57).message).toBe("Fuera del verde");
    expect(practiceFeedback(w, 838)).toMatchObject({
      turn: 28 / 810,
      chance: 7,
      counterChance: 2,
      message: "¡Contraataque!",
    });
  });
  it.each([30, 60])(
    "el azul del jefe queda visible durante el intento a %i Hz",
    (hz) => {
      const w = trainingWheel(
        { room: 3, distance: 1, kind: "dodge", strong: true },
        0,
      );
      const frames = Array.from({ length: 5.5 * hz }, (_, n) =>
        Math.floor((1000 * n) / hz),
      );
      for (let offset = 0; offset < 1000; offset++) {
        w.offset = offset;
        if (
          !frames.some(
            (ms) => practiceFeedback(w, ms).message === "¡Contraataque!",
          )
        )
          throw new Error("Azul inalcanzable con inicio " + offset);
      }
    },
  );
  it("marca el mismo sector azul centrado en el control y la miniatura de la mesa", () => {
    const w = trainingWheel(
      { room: 1, distance: 1, kind: "dodge", strong: false },
      0,
    );
    const game = {
      serverNow: w.startsAt,
      players: [{ id: w.playerId, slot: 0, name: "Ada" }],
      enemies: [{ id: w.enemyId, name: "Goblin" }],
    };
    const draw = (wheel: typeof w, phone: boolean) =>
      renderToStaticMarkup(
        <CombatWheel
          game={game}
          wheel={wheel}
          onStop={phone ? () => {} : undefined}
        />,
      );
    for (const phone of [true, false]) {
      const html = draw(w, phone);
      expect(html).toContain("--green-arc:11%");
      expect(html).toContain("--blue-start:3.5%");
      expect(html).toContain("--blue-end:7.5%");
      expect(html).toContain("Contraataque en azul, 4% de la vuelta");
      for (const other of [
        { ...w, counterChance: 0 },
        { ...w, counterChance: undefined },
        { ...w, kind: "attack" as const, counterChance: undefined },
      ]) {
        const plain = draw(other, phone);
        expect(plain).not.toContain("--blue-");
        expect(plain).not.toContain("wheel-counter");
      }
    }
    expect(draw({ ...w, counterChance: 0 }, true)).toContain(
      "Sin contraataque",
    );
  });
  it("explica el error más próximo al arco y conserva la posición final", () => {
    const wheel = trainingWheel(
      { room: 1, distance: 3, kind: "attack", strong: false },
      500,
    );
    expect(practiceFeedback(wheel, 699).timing).toBe("Temprano");
    expect(practiceFeedback(wheel, 700)).toEqual({
      turn: 0,
      chance: 23,
      message: "¡Impacto!",
    });
    expect(practiceFeedback(wheel, 1022)).toEqual({
      turn: 0.23,
      chance: 23,
      message: "Fuera del verde",
      timing: "Tarde",
    });
    expect(practiceFeedback(wheel, 5500)).toEqual({
      message: "Tiempo agotado",
    });
    expect(practiceFeedback(wheel)).toEqual({ message: "Tiempo agotado" });
  });
});
