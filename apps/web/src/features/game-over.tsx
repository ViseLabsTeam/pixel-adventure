import { travelerName } from "../ui/party";
import { useState, type CSSProperties } from "react";
import type { CampaignConnection } from "../connection/use-campaign";
import { classes } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { Trophy, Skull } from "lucide-react";
import {
  columns,
  expeditionResults,
  statValue,
  type medals,
} from "./expedition-results";
import { challengeName } from "./challenge";
import { AbyssRanking } from "./abyss-ranking";
import { RoundSummary } from "./round-summary";
import { JourneyResult } from "./journey-book";
import "./expedition-results.css";

const banners = [
  "#ffd272",
  "#68daba",
  "#f08b80",
  "#8bbcfb",
  "#d2a0fa",
  "#bedb6d",
];

function PartyTally({
  players,
  totals,
}: {
  players: GameView["players"];
  totals: ReturnType<typeof expeditionResults>["totals"];
}) {
  return (
    <>
      <dl>
        {columns.map(([key, label], index) => {
          const total = statValue(totals, key);
          return (
            <div key={key} style={{ "--rank": index } as CSSProperties}>
              <dt>{label}</dt>
              <dd>
                {typeof total === "number" && total > 0 ? (
                  <>
                    <span className="result-final">{total}</span>
                    <span
                      aria-hidden="true"
                      className="result-roll"
                      style={{ "--result-tally": total } as CSSProperties}
                    />
                    <span className="result-share" aria-hidden="true">
                      {players.map(({ id, name, slot, battleStats }) => {
                        const value = battleStats?.[key];
                        return value ? (
                          <span
                            key={id}
                            title={name + " · " + value}
                            style={{
                              flexGrow: value,
                              backgroundColor: banners[slot],
                            }}
                          />
                        ) : null;
                      })}
                    </span>
                  </>
                ) : (
                  total
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {Object.values(totals).some((n) => n > 0) && (
        <ul
          className="result-key"
          aria-label="Colores de las barras por viajero"
        >
          {players.map(({ id, name, slot }) => (
            <li key={id}>
              <i
                aria-hidden="true"
                style={{ backgroundColor: banners[slot] }}
              />
              {name}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

const emblems = {
  cross: "M7 6h2v2h2v2H9v2H7v-2H5V8h2z",
  sword:
    "M10 6h2v2h-1v1h-1v1H9v1h1v1H8v-1H7v1H6v1H4v-1h1v-1h1v-1H5V8h1v1h1V8h1V7h2z",
  tower: "M5 6h1v1h1V6h2v1h1V6h1v3h-1v2h1v1H9v-2H7v2H5v-1h1V9H5z",
  moon: "M7 6h2v1H8v1H7v2h1v1h3v-1h1v1h-1v1h-1v1H7v-1H6v-1H5V8h1V7h1z",
  star: "M7 6h2v2h2v2H9v2H7v-2H5V8h2zM4 6h1v1H4zM11 6h1v1h-1zM4 11h1v1H4zM11 11h1v1h-1z",
  flame: "M7 5h2v2h1v2h1V8h1v3h-1v1H9v-2H8V9H7v3H5v-1H4V9h1V8h1v1h1z",
};
function Medal({ seal }: { seal: (typeof medals)[number]["seal"] }) {
  return (
    <svg
      width="40"
      height="45"
      viewBox="0 0 16 18"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path
        fill="#622946"
        d="M2 0h12v5h-2v2H4V5H2zM4 12h8v6h-1v-1H9v-1H7v1H5v1H4z"
      />
      <path
        fill="#df6e60"
        d="M3 0h2v5H3zM11 0h2v5h-2zM5 13h1v3H5zM10 13h1v3h-1z"
      />
      <path
        fill="#a96b39"
        d="M5 3h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V6h1V4h2z"
      />
      <path
        fill="#ffdb82"
        d="M5 3h6v1h2v2h1v5h-1v2h-2v1H5v-1H3v-2H2V6h1V4h2z"
      />
      <path
        fill="#263c46"
        d="M6 4h4v1h2v2h1v4h-2v1h-1v1H6v-1H5v-1H3V7h1V5h2z"
      />
      <path fill="#fff0ac" d={emblems[seal]} />
    </svg>
  );
}

function Honors({
  awards,
}: {
  awards: ReturnType<typeof expeditionResults>["awards"];
}) {
  if (!awards.length) return null;
  return (
    <section className="expedition-honors" aria-label="Medallas personales">
      <h2>Medallas personales</h2>
      <div className="honor-roll">
        {awards.map(({ id, name, earned }, index) => {
          const first = earned[0];
          return (
            <details key={id} style={{ "--rank": index } as CSSProperties}>
              <summary>
                <Medal seal={first.seal} />
                <span>
                  <strong>{name}</strong>
                  <b>{first.title}</b>
                </span>
                <small>×{earned.length}</small>
              </summary>
              <ul>
                {earned.map((m) => (
                  <li key={m.key}>
                    <b>{m.title}</b>
                    <span>
                      {m.label} · {m.value} / {m.goal}
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      <p>Elegí un viajero para ver sus hazañas y la meta de cada medalla.</p>
    </section>
  );
}

export function GameOver({
  game,
  onHome,
  host,
  playerId,
}: {
  game: GameView;
  onHome: () => void;
  host?: CampaignConnection;
  playerId?: string | null;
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
      data-celebrate={won && expedition && complete}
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
              (game.abyss
                ? " · El Abismo Eterno · Oleada " + game.abyss.wave
                : finale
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
              : game.abyss
                ? "El Abismo los reclama"
                : "El grupo ha caído"}
        </h1>
        <RoundSummary game={game} />
        {expedition && playerId && !host && (
          <JourneyResult game={game} playerId={playerId} />
        )}
        {game.abyss && (
          <AbyssRanking campaignId={game.id} wave={game.abyss.wave} />
        )}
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
            <PartyTally players={players} totals={results.totals} />
          </section>
        )}
        {expedition && <Honors awards={results.awards} />}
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
                          <dd>{statValue(battleStats, key)}</dd>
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
          {expedition &&
            complete &&
            players.some(
              (p) =>
                p.battleStats?.revives === undefined ||
                p.battleStats.counters === undefined ||
                p.battleStats.wallsBroken === undefined,
            ) && (
              <p className="game-over-note">
                — Sin registro para esta categoría. Las partidas antiguas
                cuentan los rescates, muros y contraataques desde la
                actualización.
              </p>
            )}
        </details>
        {expedition &&
          (host ? (
            <section className="rematch-actions">
              {confirm ? (
                <>
                  <p>
                    {game.abyss
                      ? "Volverán a la primera oleada"
                      : "Volverán al patio"}{" "}
                    con las mismas clases y la dificultad actual. Se reinician
                    el equipo y los niveles de esta partida.
                    {game.abyss &&
                      " Las maldiciones se disipan. El récord se conserva."}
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
