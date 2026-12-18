import { travelerName } from "../ui/party";
import { classes } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { Trophy, Skull } from "lucide-react";
import { columns, expeditionResults } from "./expedition-results";
import "./expedition-results.css";

export function GameOver({
  game,
  onHome,
}: {
  game: GameView;
  onHome: () => void;
}) {
  const won = game.status === "WON";
  const Mark = won ? Trophy : Skull;
  const players = game.players.map((p) => ({
    ...p,
    name: travelerName(p, game.players.length),
  }));
  const results = expeditionResults(players);
  const expedition = !!game.dungeon;
  const complete = game.players.every((p) => !!p.battleStats);
  return (
    <main
      className="game-over"
      data-journey={expedition}
      aria-labelledby="game-over-title"
    >
      <div className="game-over-card">
        <div className="game-over-mark">
          <Mark aria-hidden="true" size={36} />
        </div>
        <p className="game-over-eyebrow">
          {won ? "Victoria" : "Derrota"}
          {game.dungeon &&
            " · Nivel " + game.stage + " · Fase " + game.dungeon.room}{" "}
          · Ronda {game.round}
        </p>
        <h1 id="game-over-title">
          {won
            ? game.stage === 3
              ? "Las Forjas se apagan"
              : game.stage === 2
                ? "Selene ha caído"
                : "El patio está a salvo"
            : "El grupo ha caído"}
        </h1>
        {expedition && complete && (
          <section className="party-totals" aria-label="Balance del grupo">
            {results.leaders.length > 0 && (
              <details>
                <summary>
                  ✦{" "}
                  {results.leaders.length === 1
                    ? "Figura de la expedición"
                    : "Figuras de la expedición"}{" "}
                  · {results.leaders.map((p) => p.name).join(" y ")}
                </summary>
                <p>
                  Cada punto de daño suma 1, cada PV curado suma 2, cada baja
                  suma 5 y cada crítico suma 3. Los empates se comparten.
                </p>
              </details>
            )}
            <dl>
              {columns.map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{results.totals[key]}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <ul className="game-results" aria-label="Estadísticas de la expedición">
          {players.map(
            ({ id, name, classId, hp, stats, battleStats, equipment }) => (
              <li key={id}>
                <img src={classes[classId].portrait} alt="" />
                <div>
                  <h2>{name}</h2>
                  <span>{classes[classId].name}</span>
                </div>
                {expedition ? (
                  <dl>
                    {columns.map(([key, label]) => (
                      <div key={key}>
                        <dt>{label}</dt>
                        <dd>{battleStats?.[key] ?? "—"}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <dl>
                    <div>
                      <dt>Vida</dt>
                      <dd>
                        {hp}/{stats.maxHp}
                      </dd>
                    </div>
                    <div>
                      <dt>Daño infligido</dt>
                      <dd>{battleStats?.damageDealt ?? "—"}</dd>
                    </div>
                    <div>
                      <dt>Daño recibido</dt>
                      <dd>{battleStats?.damageTaken ?? "—"}</dd>
                    </div>
                    <div>
                      <dt>Bajas</dt>
                      <dd>{battleStats?.kills ?? "—"}</dd>
                    </div>
                  </dl>
                )}
                {expedition && (
                  <div className="laurels">
                    <span>
                      PV {hp}/{stats.maxHp}
                    </span>
                    {complete &&
                      results.honors[id].map((title) => (
                        <b key={title}>✦ {title}</b>
                      ))}
                    <details>
                      <summary>Equipo final</summary>
                      <p>
                        {Object.values(equipment)
                          .map((key) => key && game.items[key]?.name)
                          .filter(Boolean)
                          .join(" · ") || "Sin equipo"}
                      </p>
                    </details>
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
        {game.players.some((player) => !player.battleStats) && (
          <p className="game-over-note">
            — Sin registro de combate en esta partida.
          </p>
        )}
        <button className="game-over-action" onClick={onHome}>
          Volver al inicio
        </button>
      </div>
    </main>
  );
}
