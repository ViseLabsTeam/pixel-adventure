import { createLab, RuleError } from "@umbral/core";
import { prototype } from "@umbral/content/prototype";
import {
  simulationInputSchema,
  type SimulationInput,
  type SimulationView,
} from "@umbral/protocol";
import { labGenerator } from "./combat-lab.js";
import { fight } from "./auto-fight.js";

// Usamos las mismas reglas de colocación, especies y ocupación que en el ensayo manual.
export function validateSimulation(body: unknown) {
  const parsed = simulationInputSchema.safeParse(body);
  if (!parsed.success)
    throw new RuleError(
      "INVALID_INPUT",
      "Revisá los equipos, la cantidad de combates y los ajustes.",
    );
  const { config } = parsed.data;
  createLab(config, prototype, labGenerator(config.seed).dice);
  return parsed.data;
}
export function emptyReport({ teams, count }: SimulationInput): SimulationView {
  return {
    status: "running",
    count,
    completed: 0,
    teams: teams.map((team) => ({
      wins: 0,
      losses: 0,
      limits: 0,
      rounds: 0,
      heroes: team.map(({ classId }) => ({
        classId,
        dealt: 0,
        taken: 0,
        survived: 0,
      })),
    })),
  };
}

// Un par se publica completo. Las decisiones de A nunca consumen azar de B ni del par siguiente.
export function simulate(
  input: SimulationInput,
  progress: (report: SimulationView) => void,
) {
  const { config, teams, count, mode } = input;
  const totals = emptyReport(input);
  for (let i = 0; i < count; i++) {
    // No arrancar cada pelea un solo dado después de la anterior.
    const seed = i === 0 ? config.seed : trialSeed(config.seed, i);
    const results = teams.map((team) => fight(config, team, seed, mode));
    for (const [index, result] of results.entries()) {
      const total = totals.teams[index];
      total.rounds += result.rounds;
      if (result.outcome === "won") total.wins++;
      else if (result.outcome === "lost") total.losses++;
      else total.limits++;
      for (const hero of result.heroes) {
        const entry = total.heroes.find((h) => h.classId === hero.classId)!;
        entry.dealt += hero.dealt;
        entry.taken += hero.taken;
        if (hero.survived) entry.survived++;
      }
    }
    totals.completed++;
    if (totals.completed === count) totals.status = "done";
    progress(totals);
  }
}

function trialSeed(base: number, index: number) {
  let x = (base + Math.imul(index, 0x9e3779b9)) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return 1 + (((x ^ (x >>> 16)) >>> 0) % 2147483646);
}
