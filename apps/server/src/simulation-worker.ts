import { parentPort, workerData } from "node:worker_threads";
import { simulationInputSchema } from "@umbral/protocol";
import { simulate } from "./application/simulation.js";

const input = simulationInputSchema.parse(workerData);
let last = 0;
simulate(input, (totals) => {
  const now = performance.now();
  if (totals.status === "done" || now - last >= 350) {
    parentPort!.postMessage(totals);
    last = now;
  }
});
