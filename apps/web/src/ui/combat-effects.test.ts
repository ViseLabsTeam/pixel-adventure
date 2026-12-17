import { describe, expect, it } from "vitest";
import type { EnemyView } from "@umbral/protocol";
import { combatBadges } from "./combat-effects";

const enemy: EnemyView = {
  id: "e",
  name: "Centinela",
  archetypeId: "sentinel",
  x: 1,
  y: 0,
  hp: 7,
  maxHp: 24,
};

describe("indicadores de la mesa y el mando", () => {
  it("distingue las fases restantes de cada estado sin modificar la vista", () => {
    const target: EnemyView = {
      ...enemy,
      effects: [
        { kind: "mark", remaining: 2, sourceId: "archer" },
        { kind: "freeze", remaining: 1, sourceId: "mage" },
      ],
    };
    const badges = combatBadges(target);
    expect(badges.map((b) => b.value)).toEqual(["2", "1"]);
    expect(badges[0].description).toContain("Marca · 2 fases enemigas");
    expect(badges[1].description).toContain("Congelación · 1 fase enemiga");
    expect(combatBadges(target)).toEqual(badges);
  });

  it("no deja indicadores en un caído o una partida sin estados", () => {
    expect(combatBadges(enemy)).toEqual([]);
    expect(
      combatBadges({
        ...enemy,
        hp: 0,
        effects: [{ kind: "burn", remaining: 1, sourceId: "warrior" }],
      }),
    ).toEqual([]);
  });
});
