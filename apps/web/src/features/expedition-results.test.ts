import { it, expect } from "vitest";
import { expeditionResults } from "./expedition-results";
const ada = {
  id: "a",
  name: "Ada",
  battleStats: { damageDealt: 12, kills: 1, damageTaken: 4, criticals: 1 },
};
const luz = {
  id: "b",
  name: "Luz",
  battleStats: {
    damageDealt: 0,
    kills: 0,
    damageTaken: 1,
    healing: 10,
    equipmentFound: 2,
  },
};
it("da reconocimiento al apoyo y respeta empates", () => {
  const result = expeditionResults([ada, luz]);
  expect(result.totals).toEqual({
    damageDealt: 12,
    kills: 1,
    damageTaken: 5,
    criticals: 1,
    dodges: 0,
    healing: 10,
    equipmentFound: 2,
  });
  expect(result.leaders).toEqual([ada, luz]);
  expect(result.honors.b).toEqual(["Manos de luz", "Coleccionista"]);
});
it("no inventa líderes en un guardado sin datos", () => {
  const result = expeditionResults([{ id: "old", name: "Ruy" }]);
  expect(result.leaders).toEqual([]);
  expect(result.honors.old).toEqual([]);
});
it("reconoce los esquives al elegir la figura", () => {
  const result = expeditionResults([
    ada,
    { ...luz, battleStats: { ...luz.battleStats, dodges: 1 } },
  ]);
  expect(result.leaders.map((p) => p.id)).toEqual(["b"]);
  expect(result.honors.b).toContain("Intocable");
});
