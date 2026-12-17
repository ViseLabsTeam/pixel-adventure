import { describe, expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import { rollResult } from "../ui/dice-roll";
import { combatNotice } from "./combat-notice";
import { actionIcon, recentActionEvents } from "./table-chronicle";
import { isRoll } from "./table-dice-spotlight";

const dodge: GameView["events"][number] = {
  id: "game:7:0:MISS",
  text: "Ada esquiva",
  kind: "MISS",
  actorId: "goblin",
  targetId: "ada",
  amount: 0,
  outcome: "dodge",
};
const counter: GameView["events"][number] = {
  id: "game:7:1:COUNTER",
  text: "Ada contraataca",
  kind: "COUNTER",
  ability: "basic",
  actorId: "ada",
  targetId: "goblin",
  amount: 4,
};

describe("resultados confirmados en mando y mesa", () => {
  it("la sorpresa revela una sola tirada de D20 y el daño total sin pedir un D6", () => {
    const roll: GameView["events"][number] = {
      id: "game:7:1:ATTACK_D20",
      kind: "ATTACK_D20",
      text: "Sorpresa",
      actorId: "ada",
      targetId: "goblin",
      ability: "basic",
      dice: [16],
      amount: 22,
      surprise: true,
      outcome: "critical",
    };
    const game = { id: "game", revision: 7, events: [roll] };
    expect(isRoll(roll)).toBe(true);
    expect(rollResult(roll, [20], false)).toBe(
      "¡Sorpresa! d20: 16 · 22 de daño",
    );
    expect(combatNotice(game, "ada")).toContain("×1,50 · 22");
    expect(combatNotice(game, "otro")).toBe("");
    expect(
      recentActionEvents([
        roll,
        { ...roll, id: "game:7:2:ATTACK", kind: "ATTACK" },
      ]).map((e) => e.kind),
    ).toEqual(["ATTACK"]);
  });
  it("muestra la experiencia grupal y avisa de la subida solo a su dueño", () => {
    const xp = {
      id: "game:7:2:XP_GAINED",
      kind: "XP_GAINED",
      text: "El grupo gana 25 XP.",
      amount: 25,
    };
    const level = {
      id: "game:7:3:LEVEL_UP",
      kind: "LEVEL_UP",
      text: "Ada alcanzó el nivel 2.",
      actorId: "ada",
      amount: 2,
    };
    const game = { id: "game", revision: 7, events: [xp, level] };
    expect(combatNotice(game, "ada")).toContain("nivel 2");
    expect(combatNotice(game, "bea")).toBe(xp.text);
    expect(combatNotice({ ...game, revision: 8 }, "ada")).toBe("");
    expect(recentActionEvents(game.events)).toEqual([xp]);
  });
  it("conserva el crítico y la cantidad del servidor sin multiplicarlos otra vez", () => {
    const roll: GameView["events"][number] = {
      ...counter,
      kind: "ATTACK_D6",
      amount: 14,
      dice: [6],
      outcome: "critical",
    };
    expect(rollResult(roll, [6], true)).toBe(
      "¡Crítico! d6: 6 · 14 de daño final",
    );
    expect(
      rollResult({ ...roll, outcome: undefined, amount: 0 }, [6], true),
    ).not.toContain("Crítico");
    expect(
      rollResult(
        { ...roll, outcome: undefined, dice: [20], kind: "ATTACK_D20" },
        [20],
        false,
      ),
    ).toBe("d20: 20");
    expect(
      combatNotice({ id: "game", revision: 7, events: [roll] }, "ada"),
    ).toContain("14 de daño total");
  });
  it("distingue la esquiva de un fallo ordinario sin inferirla de los dados", () => {
    for (const kind of ["MISS", "ATTACK_MISS_ROLL"]) {
      expect(rollResult({ ...dodge, kind }, [20], false)).toContain(
        "esquivado",
      );
      expect(
        rollResult({ ...dodge, kind, outcome: undefined }, [20], false),
      ).toContain("Falló");
    }
  });
  it("muestra la respuesta en la crónica y el mando del defensor sin lanzar dados", () => {
    const game = { id: "game", revision: 7, events: [dodge, counter] };
    expect(recentActionEvents(game.events)).toEqual([dodge, counter]);
    expect(actionIcon(dodge)).not.toBe(actionIcon(counter));
    expect(isRoll(dodge)).toBe(true);
    expect(isRoll(counter)).toBe(false);
    expect(combatNotice(game, "ada")).toContain(
      "Contraataque automático · 4 de daño",
    );
    expect(combatNotice(game, "otra")).toBe("");
    expect(combatNotice({ ...game, revision: 8 }, "ada")).toBe("");
  });
});
