import { classes } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { Trophy, Skull } from "lucide-react";

export function GameOver({
  game,
  onHome,
}: {
  game: GameView;
  onHome: () => void;
}) {
  const won = game.status === "WON";
  const Mark = won ? Trophy : Skull;
  return (
    <main className="game-over" aria-labelledby="game-over-title">
      <div className="game-over-card">
        <div className="game-over-mark">
          <Mark aria-hidden="true" size={36} />
        </div>
        <p className="game-over-eyebrow">
          {won ? "Victoria" : "Derrota"} · Ronda {game.round}
        </p>
        <h1 id="game-over-title">
          {won
            ? game.stage === 2
              ? "Selene ha caído"
              : "El patio está a salvo"
            : "El grupo ha caído"}
        </h1>
        <ul className="game-results" aria-label="Estadísticas de la expedición">
          {game.players.map(({ id, name, classId, hp, stats, battleStats }) => (
            <li key={id}>
              <img src={classes[classId].portrait} alt="" />
              <div>
                <h2>{name}</h2>
                <span>{classes[classId].name}</span>
              </div>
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
            </li>
          ))}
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
