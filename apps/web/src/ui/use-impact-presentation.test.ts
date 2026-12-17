import { describe, expect, it } from "vitest";
import { combatPresentation, diceTimings } from "@umbral/content";
import { impactWindow } from "./use-impact-presentation";

describe("presentación de los resultados de combate", () => {
  it.each(["ATTACK_D20", "ATTACK_MISS_ROLL"])(
    "espera el giro del D20 antes de revelar %s",
    (kind) => {
      expect(
        impactWindow(kind, diceTimings.d20 + combatPresentation.rollResultMs),
      ).toEqual({ result: diceTimings.d20, health: null });
    },
  );
  it("muestra la respuesta al llegar al atacante y después cambia su vida", () => {
    expect(impactWindow("COUNTER", 900)).toEqual({ result: 300, health: 450 });
  });
  it("una actualización demorada no reinicia los tiempos", () => {
    expect(impactWindow("COUNTER", 500)).toEqual({ result: 0, health: 50 });
    expect(impactWindow("ENEMY", 150)).toEqual({ result: 0, health: 0 });
  });
});
