import { describe, expect, it } from "vitest";
import { talentTrees } from "@umbral/content";
import { experience, talentOptions } from "./talent-menu";

describe("experiencia en la ficha", () => {
  it("muestra XP acumulada y llena la barra solo con el progreso del nivel actual", () => {
    expect(experience({ level: 1, xp: 0, points: 0, talents: [] })).toEqual({
      text: "0/50 XP",
      percent: 0,
    });
    expect(experience({ level: 3, xp: 175, points: 2, talents: [] })).toEqual({
      text: "175/225 XP",
      percent: 50,
    });
    expect(experience({ level: 6, xp: 500, points: 5, talents: [] })).toEqual({
      text: "500 XP · Máx.",
      percent: 100,
    });
  });

  it.each([
    "paladin",
    "warrior",
    "mage",
    "archer",
    "druid",
    "bard",
    "necromancer",
  ] as const)(
    "respeta el orden de cada rama de %s y los puntos confirmados",
    (classId) => {
      const [first, second] = talentTrees[classId][0].nodes;
      const progress = { level: 3, xp: 125, points: 1, talents: [first.id] };
      const [left, right] = talentOptions(classId, progress);
      expect(left.nodes.map((n) => n.available)).toEqual([
        false,
        true,
        false,
        false,
      ]);
      expect(left.nodes[1].rulesOut).toBe(right.nodes[3].name);
      expect(left.nodes[0].learned).toBe(true);
      expect(left.nodes[2].requires).toBe(second.name);
      expect(right.nodes.map((n) => n.available)).toEqual([
        true,
        false,
        false,
        false,
      ]);
      const spent = talentOptions(classId, {
        ...progress,
        points: 0,
        talents: [first.id, second.id],
      });
      expect(
        spent.flatMap((branch) => branch.nodes).some((node) => node.available),
      ).toBe(false);
      expect(spent[0].nodes[2].requires).toBeNull();
      expect(spent[1].nodes[3].excluded).toBe(true);
      const ready = talentOptions(classId, {
        level: 5,
        xp: 350,
        points: 1,
        talents: left.nodes.slice(0, 3).map((n) => n.id),
      });
      expect(ready[0].nodes[3]).toMatchObject({
        available: true,
        specialization: true,
        excluded: false,
      });
      expect(progress.talents).toEqual([first.id]);
    },
  );
});
