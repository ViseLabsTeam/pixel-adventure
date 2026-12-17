import { describe, expect, it } from "vitest";
import { addPlayer, createGame } from "@umbral/core";
import {
  animationTimings,
  combatPresentation,
  movementStepMs,
  diceTimings,
} from "@umbral/content";
import { prototype } from "@umbral/content/prototype";
import { animationDuration } from "../src/application/animation-duration";

const gameWithPlayer = () =>
  addPlayer(
    createGame("campaign", "ABC234", prototype),
    "one",
    "Ada",
    "paladin",
    prototype,
  );

describe("duración de presentación", () => {
  it("reserva 900 ms por contraataque nuevo sin repetir los de otra fase", () => {
    const before = gameWithPlayer();
    const counter = {
      id: "old",
      kind: "COUNTER",
      actorId: "one",
      targetId: "goblin",
      text: "",
      ability: "basic" as const,
      amount: 4,
    };
    before.events.push(counter);
    const after = structuredClone(before);
    for (const hero of ["one", "two"]) {
      after.events.push(
        {
          id: "miss-" + hero,
          kind: "MISS",
          actorId: "goblin",
          targetId: hero,
          text: "",
          outcome: "dodge",
          amount: 0,
        },
        { ...counter, id: "counter-" + hero, actorId: hero },
      );
    }
    expect(combatPresentation.counterMs).toBe(900);
    expect(animationDuration(before, after, { type: "END_TURN" }, "one")).toBe(
      2 * (animationTimings.goblin.basic + combatPresentation.totalMs + 900),
    );
    expect(animationDuration(after, after, { type: "END_TURN" }, "one")).toBe(
      0,
    );
  });
  it("reserva 2 segundos para cada dirección de un paso", () => {
    const game = gameWithPlayer();
    expect(movementStepMs).toBe(2000);
    for (const direction of ["UP", "DOWN", "LEFT", "RIGHT"] as const)
      expect(
        animationDuration(game, game, { type: "MOVE_STEP", direction }, "one"),
      ).toBe(movementStepMs);
  });

  it("espera cada dado antes del clip y la transición de vida", () => {
    const game = gameWithPlayer();
    expect(
      animationDuration(
        game,
        game,
        { type: "ATTACK", targetId: "enemy", ability: "basic" },
        "one",
      ),
    ).toBe(diceTimings.d20 + 1250);
    game.pendingAttack = {
      actorId: "one",
      targetId: "enemy",
      ability: "basic",
      d20: 10,
    };
    expect(
      animationDuration(game, game, { type: "ROLL_ATTACK_D6" }, "one"),
    ).toBe(
      diceTimings.d6 +
        1250 +
        animationTimings.paladin.basic +
        combatPresentation.totalMs,
    );
  });

  it("reserva solo la animación de Impacto consagrado, sin dados ni daño", () => {
    const game = gameWithPlayer();
    expect(
      animationDuration(
        game,
        game,
        { type: "CAST_PALADIN", ability: "special" },
        "one",
      ),
    ).toBe(animationTimings.paladin.special);
  });

  it("Juicio contra tres enemigos comparte un D6, una animación y una presentación del daño", () => {
    const before = gameWithPlayer();
    const targetIds = before.enemies.slice(0, 3).map((enemy) => enemy.id);
    expect(targetIds).toHaveLength(3);
    before.pendingAttack = {
      actorId: "one",
      targetId: targetIds[0],
      targetIds,
      ability: "ultimate",
      d20: 18,
    };
    const after = structuredClone(before);
    after.pendingAttack = null;
    for (const targetId of targetIds) {
      after.events.push({
        id: `judgment-${targetId}`,
        kind: "ATTACK",
        text: "",
        actorId: "one",
        targetId,
        ability: "ultimate",
        amount: 4,
      });
    }
    expect(
      animationDuration(before, after, { type: "ROLL_ATTACK_D6" }, "one"),
    ).toBe(
      diceTimings.d6 +
        1250 +
        animationTimings.paladin.ultimate +
        combatPresentation.totalMs,
    );
  });

  it("presenta movimiento enemigo y ataques sucesivos sin adelantar el turno", () => {
    const before = gameWithPlayer();
    const after = structuredClone(before);
    after.enemies[0].x++;
    after.events.push(
      {
        id: "guard-1",
        kind: "GUARD",
        text: "",
        actorId: "paladin",
        targetId: "one",
        amount: 1,
      },
      {
        id: "attack-1",
        kind: "ENEMY",
        text: "",
        actorId: "goblin",
        targetId: "one",
        amount: 3,
      },
      {
        id: "attack-2",
        kind: "MISS",
        text: "",
        actorId: "sentinel",
        targetId: "one",
        amount: 0,
      },
    );
    expect(animationDuration(before, after, { type: "END_TURN" }, null)).toBe(
      movementStepMs +
        animationTimings.goblin.basic +
        1100 +
        combatPresentation.totalMs * 2,
    );
  });
});
