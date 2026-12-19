import { travelerName } from "../ui/party";
import { useState } from "react";
import type { CampaignConnection } from "../connection/use-campaign";
import { classes } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { Trophy, Skull } from "lucide-react";
import { columns, expeditionResults } from "./expedition-results";
import { challengeName } from "./challenge";
import "./expedition-results.css";

export function GameOver({
  game,
  onHome,
  host,
}: {
  game: GameView;
  onHome: () => void;
  host?: CampaignConnection;
}) {
  const [confirm, setConfirm] = useState(false);
  const locked = !host?.connected || !!host.pending || host.animating;
  const won = game.status === "WON";
  const finale = !!game.dungeon?.finale;
  const challenge = won && game.stage === 3 && game.dungeon?.treasure;
  const Mark = won ? Trophy : Skull;
  const players = game.players.map((p) => ({
    ...p,
    name: travelerName(p, game.players.length),
  }));
  const results = expeditionResults(players);
  const expedition = !!game.dungeon;
  const complete = game.players.every((p) => !!p.battleStats);
  const casualty =
    !won &&
    ["hardcore", "tontin"].includes(game.dungeon?.challenge ?? "") &&
    players.find((p) => p.hp === 0);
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
            " · " +
              challengeName(game.dungeon.challenge) +
              (finale
                ? " · La última apuesta"
                : " · Nivel " +
                  game.stage +
                  " · Fase " +
                  game.dungeon.room)}{" "}
          · Ronda {game.round}
        </p>
        <h1 id="game-over-title">
          {won
            ? finale
              ? "El umbral se rompe"
              : game.stage === 3
                ? "Las Forjas se apagan"
                : game.stage === 2
                  ? "Selene ha caído"
                  : "El patio está a salvo"
            : casualty
              ? casualty.name + " ha caído"
              : "El grupo ha caído"}
        </h1>
        {won && finale && (
          <p>
            El Anfitrión suelta la última carta. De cada asiento vacío se
            levanta un alma. Esta vez, todos vuelven a casa.
          </p>
        )}
        {challenge && (
          <section className="final-wager">
            <img src="/assets/maestro/maestro.PNG" alt="" />
            <div>
              <span className="eyebrow">✦ La última apuesta ✦</span>
              <h2>«Queda un asiento. El mío.»</h2>
              <p>
                El Anfitrión baraja el mazo. En cada carta reconocen la cara de
                un viajero que nunca volvió.
              </p>
              {host ? (
                <>
                  <p>
                    Conservan el botín y recuperan la vida. Si caen, la
                    expedición termina en derrota.
                  </p>
                  <button
                    className="button gold"
                    disabled={
                      locked ||
                      game.players.some(
                        (p) => !game.onlinePlayerIds.includes(p.id),
                      )
                    }
                    onClick={() =>
                      host.command({ type: "HOST_DUEL" }, game.revision)
                    }
                  >
                    Desafiar al Anfitrión
                  </button>
                  {game.players.some(
                    (p) => !game.onlinePlayerIds.includes(p.id),
                  ) && <p>Esperando que se reconecten todos los controles.</p>}
                </>
              ) : (
                <p>La mesa decide si acepta el duelo.</p>
              )}
            </div>
          </section>
        )}
        {casualty && (
          <p>Una sola baja termina la expedición. No hay resurrecciones.</p>
        )}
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
                  Cada punto de daño suma 1, cada PV curado o esquive suma 2,
                  cada baja suma 5 y cada crítico suma 3. Los empates se
                  comparten.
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
        <details className="expedition-ledger" open={!expedition}>
          <summary>Crónica de los viajeros · Estadísticas y equipo</summary>
          <ul
            className="game-results"
            aria-label="Estadísticas de la expedición"
          >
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
                          <dd>
                            {battleStats?.[key] ??
                              (key === "dodges" && battleStats ? 0 : "—")}
                          </dd>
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
        </details>
        {expedition &&
          (host ? (
            <section className="rematch-actions">
              {confirm ? (
                <>
                  <p>
                    Volverán al patio con las mismas clases y la dificultad
                    actual. Se reinician el equipo y los niveles de esta
                    partida.
                  </p>
                  <button
                    className="button gold"
                    disabled={locked}
                    onClick={() =>
                      host.command({ type: "REMATCH" }, game.revision)
                    }
                  >
                    Confirmar revancha
                  </button>
                  <button className="button" onClick={() => setConfirm(false)}>
                    Cancelar
                  </button>
                </>
              ) : (
                <button
                  className="button gold"
                  onClick={() => setConfirm(true)}
                >
                  Revancha con el mismo grupo
                </button>
              )}
            </section>
          ) : (
            <p>
              Si la mesa pide revancha, seguí en esta pantalla para conservar tu
              personaje.
            </p>
          ))}
        <button className="game-over-action" onClick={onHome}>
          Volver al inicio
        </button>
      </div>
    </main>
  );
}
