import { useEffect, useRef, useState } from "react";
import {
  simulationInputSchema,
  simulationViewSchema,
  type SimulationInput,
  type SimulationView,
} from "@umbral/protocol";

export async function readSimulation(
  stream: ReadableStream<Uint8Array>,
  input: SimulationInput,
  receive: (v: SimulationView) => void,
) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let pending = "";
  let completed = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += decoder.decode(value, { stream: true });
      let boundary;
      while ((boundary = pending.indexOf("\n")) !== -1) {
        const parsed = simulationViewSchema.safeParse(
          JSON.parse(pending.slice(0, boundary)),
        );
        if (!parsed.success) throw new Error("Informe de simulación inválido.");
        const report = parsed.data;
        if (
          report.count !== input.count ||
          report.completed < completed ||
          report.teams.length !== input.teams.length ||
          report.teams.some(
            (t, i) =>
              t.heroes.length !== input.teams[i].length ||
              t.heroes.some((h, j) => h.classId !== input.teams[i][j].classId),
          )
        )
          throw new Error("El informe no corresponde a esta simulación.");
        completed = report.completed;
        pending = pending.slice(boundary + 1);
        receive(parsed.data);
        if (parsed.data.status === "failed")
          throw new Error(
            "La simulación no pudo terminar. Probá con un lote más chico.",
          );
        if (parsed.data.status === "done") return;
      }
      if (pending.length > 16384)
        throw new Error("Informe de simulación demasiado grande.");
    }
    throw new Error(
      "Se interrumpió la simulación. Podés repetirla con la misma semilla.",
    );
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export function useSimulation() {
  const active = useRef<AbortController | null>(null);
  const [view, setView] = useState<SimulationView>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    [],
  );
  function cancel() {
    if (!active.current) return;
    active.current.abort();
    active.current = null;
    setView((last) =>
      last?.status === "running" ? { ...last, status: "cancelled" } : last,
    );
    setBusy(false);
  }
  async function start(input: SimulationInput) {
    if (active.current) return;
    const valid = simulationInputSchema.safeParse(input);
    if (!valid.success) {
      setError("Revisá las clases y los modificadores de cada equipo.");
      return;
    }
    setError("");
    setBusy(true);
    setView(undefined);
    const task = new AbortController();
    active.current = task;
    try {
      const result = await fetch("/api/lab/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(valid.data),
        signal: task.signal,
      });
      if (!result.ok || !result.body) {
        const failure: unknown = await result.json().catch(() => null);
        throw new Error(
          failure &&
          typeof failure === "object" &&
          "message" in failure &&
          typeof failure.message === "string"
            ? failure.message
            : "No se pudo iniciar la simulación.",
        );
      }
      await readSimulation(result.body, valid.data, (report) => {
        if (active.current === task) setView(report);
      });
    } catch (e) {
      if (active.current === task) {
        setError(
          e instanceof Error ? e.message : "No se pudo calcular el informe.",
        );
        setView((last) => (last ? { ...last, status: "failed" } : last));
      }
    } finally {
      if (active.current === task) {
        active.current = null;
        setBusy(false);
      }
    }
  }
  return { view, busy, error, start, cancel };
}
