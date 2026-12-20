import { useEffect, useState } from "react";
import { classes } from "@umbral/content";
import type { ApiResponse } from "@umbral/protocol";
import { api, loadSession } from "../connection/use-campaign";
import { challengeName } from "./challenge";
import { AbyssSigil } from "./abyss";

type Ranking = ApiResponse<"abyss-ranking">;

export function AbyssLedger({ entries }: { entries: Ranking["entries"] }) {
  return (
    <details className="abyss-ledger" open>
      <summary>Clasificación histórica · 10 mejores intentos</summary>
      {entries.length === 0 ? (
        <p>La crónica sigue en blanco.</p>
      ) : (
        <ol tabIndex={0} aria-label="Intentos destacados">
          {entries.map(({ wave, classes: team, challenge, mine }, index) => (
            <li key={index} data-mine={mine}>
              <span aria-label={"Puesto " + (index + 1)}>#{index + 1}</span>
              <div>
                <b>
                  {challengeName(challenge)}
                  {mine && <em> · Tu mesa</em>}
                </b>
                <small>{team.map((id) => classes[id].name).join(" · ")}</small>
              </div>
              <strong>
                {wave} <small>{wave === 1 ? "oleada" : "oleadas"}</small>
              </strong>
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

export function AbyssRanking({
  campaignId,
  wave,
}: {
  campaignId: string;
  wave: number;
}) {
  const [result, setResult] = useState<Ranking | "error">();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const session = loadSession();
    if (!session || session.campaignId !== campaignId) {
      setResult("error");
      return;
    }
    let stale = false;
    setResult(undefined);
    void api("abyss-ranking", {}, session.token).then(
      (data) => {
        if (!stale) setResult(data);
      },
      () => {
        if (!stale) setResult("error");
      },
    );
    return () => {
      stale = true;
    };
  }, [campaignId, wave, attempt]);
  return (
    <section className="abyss-ranking" aria-label="El Abismo Eterno">
      <div className="abyss-score">
        <div>
          Oleadas superadas<strong>{wave - 1}</strong>
        </div>
        <AbyssSigil />
        <div>
          Récord de la mesa
          <strong className="abyss-best">
            {result && result !== "error" ? result.best : "—"}
          </strong>
        </div>
      </div>
      {!result ? (
        <p role="status">Consultando la crónica…</p>
      ) : result === "error" ? (
        <p role="alert">
          No se pudo consultar la clasificación.{" "}
          <button
            type="button"
            className="button"
            onClick={() => retry((n) => n + 1)}
          >
            Reintentar
          </button>
        </p>
      ) : (
        <AbyssLedger entries={result.entries} />
      )}
    </section>
  );
}
