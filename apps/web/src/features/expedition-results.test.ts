import { it, expect } from "vitest";
import { expeditionResults, medals } from "./expedition-results";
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

it("otorga cada medalla al alcanzar su meta y solo una vez por persona", () => {
  const zero = { damageDealt: 0, damageTaken: 0, kills: 0 };
  for (const m of medals) {
    const party = [m.goal - 1, m.goal, m.goal * 2].map((value, i) => ({
      id: String(i),
      name: "Ruy",
      battleStats: { ...zero, [m.key]: value },
    }));
    const result = expeditionResults(party);
    expect(
      result.awards.map((p) => [p.id, p.earned.map((e) => e.title)]),
    ).toEqual([
      ["1", [m.title]],
      ["2", [m.title]],
    ]);
    expect(expeditionResults(party)).toEqual(result);
  }
});
it("suma los tres contadores, comparte títulos y conserva el cálculo de la figura", () => {
  const extra = { revives: 1, counters: 2, wallsBroken: 1 };
  const party = [ada, luz].map((p) => ({
    ...p,
    battleStats: { ...p.battleStats, ...extra },
  }));
  const result = expeditionResults(party);
  expect(result.totals).toMatchObject({
    revives: 2,
    counters: 4,
    wallsBroken: 2,
  });
  expect(result.leaders).toEqual(party);
  for (const p of party) {
    expect(result.honors[p.id]).toEqual(
      expect.arrayContaining([
        "Hoja del retorno",
        "Guardián de vidas",
        "Maestro de asedio",
      ]),
    );
  }
});
it("no compara categorías ausentes de un guardado anterior", () => {
  const current = { ...luz, battleStats: { ...luz.battleStats, revives: 1 } };
  const result = expeditionResults([ada, current]);
  expect(result.totals.revives).toBeUndefined();
  expect(result.honors.b).not.toContain("Guardián de vidas");
  expect(result.awards[0].earned[0].title).toBe("Luz del umbral");
  expect(expeditionResults([ada, { id: "x", name: "Viaje" }]).leaders).toEqual(
    [],
  );
});
