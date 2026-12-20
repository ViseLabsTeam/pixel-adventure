import { it, expect } from "vitest";
import type { SimulationInput, SimulationView } from "@umbral/protocol";
import { readSimulation } from "./use-simulation";

const input: SimulationInput = {
  config: {
    room: 1,
    stage: 1,
    seed: 1,
    challenge: "normal",
    traps: false,
    heroes: [{ classId: "archer", x: 2, y: 1, hpPercent: 100, resource: 0 }],
    enemies: [{ kind: "goblin", x: 2, y: 3, light: false, hpPercent: 100 }],
  },
  mode: "random",
  count: 10,
  teams: [
    [{ classId: "archer", damage: 0, armor: 0, resistance: 0, accuracy: 0 }],
  ],
};
function report(n: number): SimulationView {
  return {
    status: n === 10 ? "done" : "running",
    count: 10,
    completed: n,
    teams: [
      {
        wins: n,
        losses: 0,
        limits: 0,
        rounds: n,
        heroes: [{ classId: "archer", dealt: n * 20, taken: 0, survived: n }],
      },
    ],
  };
}
function stream(...values: SimulationView[]) {
  const text = values.map((v) => JSON.stringify(v) + "\n").join("");
  return new ReadableStream<Uint8Array>({
    start(c) {
      const data = new TextEncoder().encode(text);
      c.enqueue(data.slice(0, 20));
      c.enqueue(data.slice(20));
      c.close();
    },
  });
}
it("maneja líneas divididas y múltiples entregas por paquete", async () => {
  const received: number[] = [];
  await readSimulation(stream(report(0), report(6), report(10)), input, (v) =>
    received.push(v.completed),
  );
  expect(received).toEqual([0, 6, 10]);
});
it("ignora retrocesos y rechaza respuestas de otra formación o tamaño", async () => {
  for (const wrong of [
    report(3),
    { ...report(10), teams: report(10).teams.concat(report(10).teams) },
    { ...report(5), count: 100 as const },
    report(7),
  ]) {
    if (wrong.completed === 7) wrong.teams[0].heroes[0].classId = "mage";
    const received: number[] = [];
    await expect(
      readSimulation(stream(report(4), wrong), input, (v) =>
        received.push(v.completed),
      ),
    ).rejects.toThrow(/no corresponde/);
    expect(received).toEqual([4]);
  }
});
it("un corte con datos parciales no cuenta como ensayo completo", async () => {
  await expect(
    readSimulation(stream(report(4)), input, () => {}),
  ).rejects.toThrow(/interrumpió/);
});
