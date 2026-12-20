import { expect, it } from "vitest";
import {
  simulationViewSchema,
  type LabConfig,
  type LabTeam,
  type SimulationInput,
  type SimulationView,
} from "@umbral/protocol";
import { fight } from "../src/application/auto-fight";
import {
  emptyReport,
  simulate,
  validateSimulation,
} from "../src/application/simulation";

const team: LabTeam = (
  ["warrior", "paladin", "archer", "mage", "druid", "bard"] as const
).map((classId) => ({
  classId,
  damage: 0,
  armor: 0,
  resistance: 0,
  accuracy: 0,
}));

function setup(size = 1): SimulationInput {
  const heroes = team.slice(0, size);
  return {
    count: 10,
    mode: "random",
    config: {
      stage: 1,
      room: 1,
      traps: false,
      challenge: "normal",
      seed: 4251,
      heroes: heroes.map(({ classId }, y) => ({
        classId,
        hpPercent: 100,
        resource: 100,
        x: 2,
        y,
      })),
      enemies: [{ kind: "goblin", x: 3, y: 0, hpPercent: 100, light: false }],
    },
    teams: [heroes],
  };
}

function run(request: SimulationInput) {
  const input = validateSimulation(request);
  const before = structuredClone(input);
  const reports: SimulationView[] = [];
  simulate(input, (progress) =>
    reports.push(simulationViewSchema.parse(progress)),
  );
  expect(input).toEqual(before);
  expect(reports).toHaveLength(input.count);
  for (const [i, report] of reports.entries()) {
    expect(report.completed).toBe(i + 1);
    expect(report.status).toBe(i + 1 === input.count ? "done" : "running");
    expect(report.teams).toHaveLength(input.teams.length);
    for (const t of report.teams) {
      expect(t.wins + t.losses + t.limits).toBe(i + 1);
      expect(t.rounds).toBeGreaterThanOrEqual(i + 1);
      expect(t.rounds).toBeLessThanOrEqual(25 * (i + 1));
    }
  }
  return reports;
}

it("admite lotes de 10, 100 y 1000 con los extremos de los ajustes", () => {
  const request = setup(2);
  Object.assign(request.teams[0][0], { damage: -50, armor: 10 });
  Object.assign(request.teams[0][1], {
    damage: 100,
    resistance: -10,
    accuracy: 10,
  });
  for (const count of [10, 100, 1000]) {
    const input = validateSimulation({ ...request, count });
    const start = simulationViewSchema.parse(emptyReport(input));
    expect(start).toMatchObject({ count, completed: 0, status: "running" });
    expect(
      simulationViewSchema.safeParse({ ...start, status: "done" }).success,
    ).toBe(false);
  }
});

it("rechaza parámetros, equipos, casillas y especies inválidas antes de simular", () => {
  const input = setup(2);
  const [a, b] = input.teams[0];
  const enemy = input.config.enemies[0];
  for (const changed of [
    { count: 0 },
    { count: 1001 },
    { mode: "cheat" },
    { campaignId: "other" },
    { teams: [] },
    { teams: [[a]] },
    {
      teams: [
        [a, b],
        [a, b],
        [a, b],
      ],
    },
    {
      teams: [
        [a, b],
        [a, a],
      ],
    },
    ...[
      { damage: 101 },
      { damage: -51 },
      { armor: 0.5 },
      { resistance: 11 },
      { accuracy: -11 },
      { hp: 100 },
      { classId: "unknown" },
    ].map((change) => ({ teams: [[a, { ...b, ...change }]] })),
    ...[{ x: 2 }, { x: 4 }, { kind: "unknown" }].map((change) => ({
      config: { ...input.config, enemies: [{ ...enemy, ...change }] },
    })),
  ]) {
    expect(() => validateSimulation({ ...input, ...changed })).toThrow();
  }
});

it("publica pares completos y reproduce cada muestra con la misma semilla", () => {
  const input = setup();
  input.teams.push(structuredClone(input.teams[0]));
  const reports = run(input);
  for (const report of reports)
    expect(report.teams[0]).toEqual(report.teams[1]);
  expect(run(input)).toEqual(reports);
  const [first] = reports[0].teams;
  const duel = fight(
    input.config,
    input.teams[0],
    input.config.seed,
    input.mode,
  );
  expect(first.rounds).toBe(duel.rounds);
  expect(first.heroes[0]).toEqual({
    ...duel.heroes[0],
    survived: Number(duel.heroes[0].survived),
  });
  expect(run({ ...input, config: { ...input.config, seed: 552 } })).not.toEqual(
    reports,
  );
});

it("intercambiar dos composiciones no cambia sus resultados ni consume el azar de la otra", () => {
  const input = setup();
  const original = run(input);
  input.teams.push([{ ...team[2], armor: 6, accuracy: 3 }]);
  const ab = run(input);
  const ba = run({ ...input, teams: [...input.teams].reverse() });
  for (const [i, report] of ab.entries()) {
    expect(report.teams[0]).toEqual(original[i].teams[0]);
    expect(report.teams[1].heroes[0].classId).toBe("archer");
    expect(report.teams).toEqual([...ba[i].teams].reverse());
  }
});

it("el daño temporal se aplica a la pelea sin cambiar las estadísticas originales", () => {
  const input = setup();
  input.mode = "hit";
  // Al viajero le queda un PV. Si el jefe resiste, su marca basta para matarlo.
  input.config.enemies[0].kind = "final-boss";
  input.config.heroes[0].hpPercent = 1;
  input.teams.push([{ ...team[0], damage: 100 }]);
  const initial = structuredClone(input);
  const [normal, boosted] = run(input).at(-1)!.teams;
  expect(boosted.heroes[0].dealt).toBeGreaterThan(normal.heroes[0].dealt);
  expect(normal.heroes[0].taken).toBe(10);
  expect(boosted.heroes[0].taken + boosted.heroes[0].survived).toBe(10);
  expect(input).toEqual(initial);
  const repeat = run({ ...initial, teams: [initial.teams[0]] });
  expect(repeat.at(-1)!.teams[0]).toEqual(normal);
});

it.each([1, 2, 3, 4, 5, 6])(
  "resuelve con %i héroes, trampas y enemigos de distintos niveles",
  (size) => {
    const { config, teams } = setup(size);
    const scenario: LabConfig = {
      ...config,
      traps: true,
      enemies: ["goblin", "crystal-guardian", "ember-smith"].map((kind, y) => ({
        ...config.enemies[0],
        kind,
        x: 5,
        y,
      })),
    };
    const before = structuredClone(scenario);
    const result = fight(scenario, teams[0], scenario.seed, "hit");
    expect(scenario).toEqual(before);
    expect(result.heroes.map((p) => p.classId)).toEqual(
      teams[0].map((p) => p.classId),
    );
    expect(["won", "lost", "limit"]).toContain(result.outcome);
    expect(result.rounds).toBeLessThanOrEqual(25);
    expect(result.rounds).toBeGreaterThan(0);
  },
);
