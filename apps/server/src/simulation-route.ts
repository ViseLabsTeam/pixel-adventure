import type { RequestHandler } from "express";
import { Worker } from "node:worker_threads";
import { simulationViewSchema } from "@umbral/protocol";
import { emptyReport, validateSimulation } from "./application/simulation.js";

// Un proceso de simulación por instancia. El reloj de las campañas y los
// WebSockets permanecen en el hilo principal, sin esperar a las batallas.
export function simulationRoute(): RequestHandler {
  let occupied = false;
  return (req, res) => {
    if (occupied) {
      res
        .status(429)
        .json({
          message: "Ya hay una simulación en curso. Probá al terminar.",
        });
      return;
    }
    const input = validateSimulation(req.body);
    const entry = import.meta.url.endsWith(".ts")
      ? "./simulation-dev.mjs"
      : "./simulation-worker.js";
    const worker = new Worker(new URL(entry, import.meta.url), {
      workerData: input,
      execArgv: [],
      resourceLimits: { maxOldGenerationSizeMb: 128 },
    });
    occupied = true;
    let current = emptyReport(input);
    res.set({
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    });
    const line = () => JSON.stringify(current) + "\n";
    let closed = false;
    const stop = () => {
      if (closed) return;
      closed = true;
      clearTimeout(deadline);
      void worker.terminate();
    };
    const fail = () => {
      if (closed) return;
      current.status = "failed";
      if (!res.destroyed) res.end(line());
      stop();
    };
    const deadline = setTimeout(fail, 15 * 60_000);
    res.once("close", stop);
    res.once("error", stop);
    worker.once("error", fail);
    worker.once("exit", () => {
      occupied = false;
      if (!closed) fail();
    });
    worker.on("message", (value: unknown) => {
      if (closed) return;
      const parsed = simulationViewSchema.safeParse(value);
      if (!parsed.success) return fail();
      current = parsed.data;
      if (current.status === "done") {
        res.end(line());
        stop();
      } else if (!res.writableNeedDrain) res.write(line());
    });
    res.write(line());
  };
}
