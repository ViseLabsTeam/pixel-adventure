import { describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { combatPresentation, diceTimings } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { playCounter, playDodge } from "./outcome-effects";
import {
  dodgeOffset,
  impactLabel,
  impactTiming,
  isBoardAttack,
  rollDodgeDelay,
} from "./outcome-presentation";
import { isDamagingImpact } from "./impact-knockback";
import { castTargets } from "./passive-impacts";

type Event = GameView["events"][number];
const evade: Event = {
  id: "e",
  kind: "MISS",
  outcome: "dodge",
  actorId: "enemy",
  targetId: "hero",
  amount: 0,
  text: "",
};
const counter: Event = {
  id: "c",
  kind: "COUNTER",
  actorId: "hero",
  targetId: "enemy",
  ability: "basic",
  amount: 4,
  text: "",
};

describe("resultados en el tablero", () => {
  it("muestra el crítico por blanco y conserva el desglose de flechas", () => {
    const attack: Event = {
      ...counter,
      kind: "ATTACK",
      ability: "ultimate",
      outcome: "critical",
    };
    const second: Event = {
      ...attack,
      id: "b",
      targetId: "other",
      amount: 0,
      outcome: undefined,
    };
    expect(castTargets([attack, second], 0).map(impactLabel)).toEqual([
      "¡Crítico!\n-4",
      "-0",
    ]);
    expect(impactLabel({ ...attack, kind: "ENEMY" })).toBe("¡Crítico!\n-4");
    expect(
      impactLabel({ ...attack, ability: "special", hits: [2, 1, 1] }),
    ).toBe("¡Crítico!\n−2  −1  −1");
    expect(isBoardAttack({ ...attack, kind: "ATTACK_D6" })).toBe(false);
  });

  it("la esquiva tras el D20 solo usa los 650 ms finales y no inicia otro ataque", () => {
    const roll = { ...evade, kind: "ATTACK_MISS_ROLL" };
    const duration = diceTimings.d20 + 1250;
    expect(rollDodgeDelay(roll, duration)).toBe(duration - 650);
    expect(
      rollDodgeDelay({ ...roll, outcome: undefined }, duration),
    ).toBeUndefined();
    expect(rollDodgeDelay(evade, duration)).toBeUndefined();
    expect(isBoardAttack(roll)).toBe(false);
    expect(impactLabel(evade)).toBe("Esquiva");
    expect(impactLabel({ ...evade, outcome: undefined })).toBe("Fallo");
  });

  it("cuenta una sola respuesta y reserva los últimos 450 ms para la vida", () => {
    const attacks = [
      evade,
      counter,
      { ...counter, id: "g", kind: "GUARD" },
    ].filter(isBoardAttack);
    expect(attacks).toEqual([evade, counter]);
    expect(isDamagingImpact(evade)).toBe(false);
    expect(isDamagingImpact(counter)).toBe(true);
    expect(isDamagingImpact({ ...counter, amount: 0 })).toBe(false);
    expect(isDamagingImpact(counter, true)).toBe(false);
    const response = impactTiming("COUNTER");
    expect(response.flight + response.display).toBe(
      combatPresentation.counterMs,
    );
    expect(response).toEqual({
      flight: 300,
      display: 600,
      hold: 150,
      linger: 450,
    });
    expect(impactTiming("MISS").display).toBe(combatPresentation.totalMs);
  });

  it("desplaza la figura lateralmente y vuelve al origen", () => {
    const a = { x: 3, y: 1 },
      b = { x: 3, y: 5 };
    expect(dodgeOffset(a, b, 0.5)).toEqual({ x: -22, y: 0 });
    expect(dodgeOffset(a, b, 1)).toEqual({ x: 0, y: 0 });
    expect(dodgeOffset(a, a, 0.5)).toEqual({ x: 0, y: 0 });
  });
});

// Simulate the render clock without loading a browser or the Phaser runtime.
function fixture() {
  const sprite = {
    x: 2,
    y: 25,
    active: true,
    setPosition(x: number, y: number) {
      this.x = x;
      this.y = y;
    },
  };
  const actor = {
    active: true,
    x: 70,
    y: 0,
    getByName: () => sprite,
  } as unknown as Phaser.GameObjects.Container;
  let destroy: (() => void) | undefined;
  const graphics = {
    once(_event: string, listener: () => void) {
      destroy = listener;
    },
    destroy() {
      const release = destroy;
      destroy = undefined;
      release?.();
    },
    setPosition: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setRotation: vi.fn().mockReturnThis(),
    clear: vi.fn().mockReturnThis(),
    lineStyle: vi.fn().mockReturnThis(),
    lineBetween: vi.fn().mockReturnThis(),
    fillStyle: vi.fn().mockReturnThis(),
    fillCircle: vi.fn().mockReturnThis(),
    fillTriangle: vi.fn().mockReturnThis(),
  };
  const label = {
    setOrigin: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setY: vi.fn().mockReturnThis(),
    setAlpha: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  };
  const tween = vi.fn(
    (_value: {
      targets: { t: number };
      onUpdate: () => void;
      onComplete: () => void;
    }) => ({ stop: vi.fn() }),
  );
  const scene = {
    add: { graphics: () => graphics, text: () => label },
    tweens: { add: tween },
    sys: { isActive: () => true },
  } as unknown as Phaser.Scene;
  return { actor, sprite, scene, tween, graphics, label };
}

describe("ciclo de vida de la respuesta", () => {
  it("restaura la figura al interrumpir una esquiva", () => {
    const { scene, actor, sprite, tween, label } = fixture();
    const done = vi.fn();
    let reduced = false;
    playDodge(
      scene,
      { x: 0, y: 0 },
      actor,
      "Esquiva",
      100,
      650,
      () => reduced,
      done,
    );
    const clock = tween.mock.calls[0][0];
    clock.targets.t = 0.3;
    clock.onUpdate();
    expect(sprite.y).toBeGreaterThan(25);
    expect(actor.x).toBe(70);
    reduced = true;
    clock.onUpdate();
    clock.onComplete();
    expect(sprite).toMatchObject({ x: 2, y: 25 });
    expect(done).toHaveBeenCalledOnce();
    expect(label.destroy).toHaveBeenCalledOnce();
  });
  it.each(["mage", "archer", "warrior", "paladin"] as const)(
    "dirige la respuesta de %s al atacante y resuelve una sola vez",
    (hero) => {
      const { scene, actor, tween, graphics } = fixture();
      const target = fixture().actor;
      target.x = 70;
      target.y = -140;
      const land = vi.fn();
      playCounter(scene, hero, actor, target, 100, 300, () => false, land);
      const clock = tween.mock.calls[0][0];
      clock.targets.t = 0.9;
      clock.onUpdate();
      expect(graphics.setRotation).toHaveBeenCalledWith(-Math.PI / 2);
      expect(land).not.toHaveBeenCalled();
      clock.onComplete();
      graphics.destroy();
      expect(land).toHaveBeenCalledOnce();
    },
  );
  it("con movimiento reducido resuelve la respuesta sin iniciar animaciones", () => {
    const { scene, actor, tween } = fixture();
    const land = vi.fn();
    playCounter(
      scene,
      "mage",
      actor,
      fixture().actor,
      100,
      300,
      () => true,
      land,
    );
    expect(land).toHaveBeenCalledOnce();
    expect(tween).not.toHaveBeenCalled();
  });
});
