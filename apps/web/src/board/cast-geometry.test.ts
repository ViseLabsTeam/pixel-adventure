import { describe, expect, it } from "vitest";
import type { GameView } from "@umbral/protocol";
import { castGeometry } from "./cast-geometry";
import { castTargets, passiveImpacts } from "./passive-impacts";
import { tileCenter } from "./camera-geometry";

type Event = GameView["events"][number];
const from = tileCenter({ x: 5, y: 2 });
const first = tileCenter({ x: 4, y: 2 });
const attack: Event = {
  kind: "ATTACK",
  actorId: "hero",
  targetId: "a",
  ability: "ultimate",
  text: "",
  id: "1",
  amount: 8,
};

describe("una animación por lanzamiento", () => {
  it("conserva cada reacción con su blanco sin incluir la tirada siguiente", () => {
    const second = { ...attack, id: "2", targetId: "b" };
    const third = { ...attack, id: "3", targetId: "c" };
    const events = [
      { ...attack, id: "r1", kind: "REACTION" },
      attack,
      second,
      { ...third, id: "r3", kind: "REACTION" },
      third,
      { ...attack, id: "d6", kind: "ATTACK_D6" },
      { ...attack, id: "4" },
    ];
    const targets = castTargets(events, 1);
    expect(targets).toEqual([attack, second, third]);
    const { byAttack } = passiveImpacts(events);
    expect(targets.map((e) => byAttack.get(e.id)?.cue?.id)).toEqual([
      "r1",
      undefined,
      "r3",
    ]);
  });
  it("las tres flechas son un impacto, y los ataques de otros actores son independientes", () => {
    const triple = { ...attack, ability: "special" as const, hits: [3, 3, 2] };
    expect(castTargets([triple, attack], 0)).toEqual([triple]);
    expect(
      castTargets([attack, { ...attack, id: "other", actorId: "other" }], 0),
    ).toEqual([attack]);
  });
  it.each(["warrior", "archer"])(
    "extiende el efecto de %s más allá del objetivo elegido",
    (hero) => {
      const last = tileCenter({ x: 0, y: hero === "warrior" ? 2 : 1 });
      const effect = castGeometry(hero, 350, from, first, [first, last]);
      expect(effect?.end).toEqual({ x: -350, y: hero === "warrior" ? 0 : -70 });
      expect(effect?.width).toBe(924);
    },
  );
  it("reserva margen en el giro más lejano de la cadena, sin cambiar el primer destino", () => {
    const turn = tileCenter({ x: 4, y: 0 });
    const last = tileCenter({ x: 5, y: 1 });
    const effect = castGeometry("mage", 224, from, first, [first, turn, last]);
    expect(effect?.end).toEqual({ x: -70, y: 0 });
    expect(effect?.route).toEqual([
      { x: -70, y: 0 },
      { x: -70, y: -140 },
      { x: 0, y: -70 },
    ]);
    expect(effect?.height).toBe(504);
  });
  it("descarta coordenadas extremas antes de reservar texturas", () => {
    const far = { x: 1e8, y: 0 };
    expect(castGeometry("mage", 224, from, far)).toBeUndefined();
    expect(castGeometry("archer", 288, from, first, [far])?.route).toEqual([]);
  });
});
