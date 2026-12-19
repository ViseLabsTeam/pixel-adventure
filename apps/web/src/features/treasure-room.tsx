import { useState } from "react";
import { ArrowRight, Trash2 } from "lucide-react";
import type { Session } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import type { Preferences } from "../ui/shared";
import { mimicFor, mimicTiming } from "./mimic";
import { travelerName } from "../ui/party";
import { RoadStop } from "./road-stop";
import { Council } from "./council";
import { treasureCoins } from "@umbral/content";
import { SmithFeedback } from "./smith-feedback";
import { GearDetails } from "./gear-info";
import { GearComparison } from "./gear-comparison";
import { TalentMenu } from "./talent-menu";
import {
  TreasureScene,
  TreasureProgress,
  treasureFor,
  useChestReveal,
} from "./treasure-scene";
import "./treasure-room.css";

const potions = [
  ["potion", "Curación", "+12 PV y +100 de recurso"],
  ["tonic", "Furia", "+6 PV y +3 de daño por 2 turnos"],
  ["cleanse", "Pureza", "+8 PV y elimina veneno y raíces"],
] as const;

export function TreasureRoom({
  connection,
  session,
  preferences,
}: {
  connection: CampaignConnection;
  session: Session;
  preferences: Preferences;
}) {
  const { command, connected, pending, animating } = connection;
  const game = connection.game!;
  const d = game.dungeon!;
  const player =
    session.role === "PLAYER"
      ? game.players.find((p) => p.id === session.playerId)
      : undefined;
  const [choice, setChoice] = useState<(typeof potions)[number][0]>("potion");
  const [discard, setDiscard] = useState("");
  const [comparing, setComparing] = useState("");
  const [smithBusy, setSmithBusy] = useState(false);
  const ready = !!player && d.ready.includes(player.id);
  const claimed = !!player && d.claimed.includes(player.id);
  // El control reserva el tiempo de la escena compartida, sin dibujarla
  // ni adelantar el resultado aunque su accesibilidad sea distinta.
  const phase = useChestReveal(claimed, false);
  const mimic = player && mimicFor(game, player);
  const encounter = useChestReveal(!!mimic, false, mimicTiming);
  const watching = !!mimic && encounter !== "shown";
  const revealing = watching || phase === "opening" || phase === "lifting";
  const disabled = !connected || !!pending || animating || ready || revealing;
  const gear = player && treasureFor(game, player);
  const council = game.roadStop?.council;
  const voting = !!council && !council.result;
  const needsVote =
    voting && !council.votes.some((v) => v.playerId === player?.id);
  const steps =
    council || (game.roadStop && !d.claimed.length)
      ? ["Abrí", "Votá", "Preparate"]
      : ["Abrí", "Preparate"];
  const current = !claimed || revealing ? 0 : needsVote ? 1 : steps.length - 1;
  const full =
    !!game.treasureSlot &&
    !!player?.equipment[game.treasureSlot] &&
    !player.inventory.includes(null);
  const potionFull = player && !player.potions.includes(null);
  const bag = player
    ? [...player.inventory, ...player.potions].filter(
        (id): id is string => !!id,
      )
    : [];
  const points = player?.progress?.points ?? 0;
  const stop = (
    <RoadStop
      game={game}
      player={player}
      disabled={disabled}
      choose={(choice) => command({ type: "ROAD_DEAL", choice }, game.revision)}
    />
  );
  if (session.role === "PLAYER" && !player)
    return <p role="status">Recuperando tu control…</p>;
  return (
    <main
      className="treasure-room"
      data-player={!!player}
      data-moon={game.stage === 2}
      data-forge={game.stage === 3}
    >
      {game.roadStop?.kind === "smith" && (
        <SmithFeedback
          game={game}
          preferences={preferences}
          connected={connected}
          isControl={!!player}
          onBusyChange={player ? setSmithBusy : undefined}
        />
      )}
      {player ? (
        <header className="vault-controls-heading">
          <p>
            Nivel {game.stage} · Fase {d.room} de 3 ·{" "}
            {travelerName(player, game.players.length)}
          </p>
          <h1>{d.room === 3 ? "Tesoro del jefe" : "Sala del tesoro"}</h1>
          {!revealing && (
            <div className="vault-purse">
              <i aria-hidden="true" />
              {player.coins ?? 0} {player.coins === 1 ? "moneda" : "monedas"}
              <span>
                {claimed ? "Recibiste" : "Al abrir"} +{treasureCoins}
              </span>
            </div>
          )}
          {!ready && (
            <ol className="vault-steps" aria-label="Pasos del botín">
              {steps.map((step, index) => (
                <li
                  key={step}
                  aria-current={index === current ? "step" : undefined}
                  data-complete={index < current}
                >
                  <b aria-hidden="true">{index < current ? "✓" : index + 1}</b>
                  {step}
                </li>
              ))}
            </ol>
          )}
        </header>
      ) : (
        <TreasureScene game={game} preferences={preferences} />
      )}
      {player && !ready && (
        <div className="vault-control">
          {revealing && (
            <p className="vault-revealing" role="status">
              {watching ? "¡El mimético despertó!" : "Abriendo tu cofre…"}
              <small>Mirá la pantalla principal</small>
            </p>
          )}
          {!claimed && (
            <section className="treasure-potions">
              <h2>
                {potionFull
                  ? "Pociones completas"
                  : "Elegí una poción para acompañar tu premio"}
              </h2>
              {potionFull ? (
                <p>Podés liberar una casilla abajo o abrir sin poción.</p>
              ) : (
                <>
                  <div className="vault-choices">
                    {potions.map(([id, title]) => (
                      <button
                        type="button"
                        key={id}
                        data-potion={id}
                        aria-pressed={choice === id}
                        disabled={disabled}
                        onClick={() => setChoice(id)}
                      >
                        <span aria-hidden="true" className="pixel-vial" />
                        {title}
                      </button>
                    ))}
                  </div>
                  <p aria-live="polite">
                    {potions.find(([id]) => id === choice)?.[2]}
                  </p>
                </>
              )}
              {full && (
                <p role="alert">
                  La bolsa está llena. Liberá un espacio para guardar la pieza
                  anterior.
                </p>
              )}
            </section>
          )}
          {!revealing && claimed && (
            <Council
              game={game}
              playerId={player.id}
              disabled={disabled || smithBusy}
              vote={(accept) =>
                command({ type: "ROAD_VOTE", accept }, game.revision)
              }
            />
          )}
          {!revealing && phase === "shown" && gear && (
            <details className="treasure-offer">
              <summary>
                <svg
                  viewBox="0 0 16 14"
                  width="32"
                  height="28"
                  shapeRendering="crispEdges"
                  aria-hidden="true"
                >
                  <path fill="#c07d42" d="M1 5h14v8H1z" />
                  <path fill="#6e3740" d="M2 6h12v6H2z" />
                  <path
                    fill="#ffc766"
                    d="M1 4h14v2H1zM2 7h2v5H2zM12 7h2v5h-2zM6 6h4v4H6z"
                  />
                  <path
                    fill="#ffefad"
                    d="M7 0h2v4H7zM6 1h4v2H6zM2 2h2v1H2zM12 2h2v1h-2zM6 6h4v1H6z"
                  />
                  <path fill="#3d1d26" d="M7 7h2v2H7z" />
                </svg>
                <strong>{gear.name}</strong>
                <small>
                  {gear.slot && player.equipment[gear.slot] === gear.id
                    ? "Pieza equipada"
                    : "En tu bolsa"}
                  {" · Ver atributos"}
                </small>
              </summary>
              <GearDetails
                item={gear}
                equipment={player.equipment}
                items={game.items}
              />
            </details>
          )}
          {!revealing && (
            <>
              <section className="treasure-hero">
                <div>
                  <strong>Árbol de talentos</strong>
                  <small>
                    {points === 1
                      ? "1 punto disponible"
                      : points + " puntos disponibles"}
                  </small>
                </div>
                <TalentMenu
                  treasure
                  player={player}
                  revision={game.revision}
                  active
                  enabled={!disabled}
                  attackPending={false}
                  saving={!!pending}
                  error={connection.error}
                  learn={(talentId, revision) =>
                    command({ type: "LEARN_TALENT", talentId }, revision)
                  }
                />
              </section>
              {claimed && stop}
              {!!bag.length && (
                <details
                  className="treasure-bag"
                  open={(!claimed && full) || undefined}
                >
                  <summary>Bolsa y pociones · Gestionar objetos</summary>
                  {bag.map((id) => {
                    const item = game.items[id];
                    const held =
                      voting && council.kind === "curse" && gear?.id === id;
                    return (
                      <div key={id}>
                        <span>
                          {player.rune === id && "✦ "}
                          {item.name}
                          {item.gear?.cursed && " · Maldita"}
                        </span>
                        {item.slot && (
                          <details
                            className="vault-compare"
                            open={comparing === id}
                            onToggle={(event) => {
                              const open = event.currentTarget.open;
                              setComparing((previous) =>
                                open ? id : previous === id ? "" : previous,
                              );
                            }}
                          >
                            <summary aria-label={"Comparar " + item.name}>
                              Comparar
                            </summary>
                            {comparing === id && (
                              <GearComparison
                                item={item}
                                equipment={player.equipment}
                                items={game.items}
                                rune={player.rune}
                              />
                            )}
                          </details>
                        )}
                        {item.slot && (
                          <button
                            className="button"
                            disabled={disabled}
                            onClick={() =>
                              command(
                                { type: "EQUIP", itemId: id },
                                game.revision,
                              )
                            }
                          >
                            Equipar
                          </button>
                        )}
                        {held ? (
                          <small>En votación</small>
                        ) : discard === id ? (
                          <>
                            <button
                              className="button"
                              disabled={disabled}
                              onClick={() => {
                                command(
                                  { type: "DISCARD_ITEM", itemId: id },
                                  game.revision,
                                );
                                setDiscard("");
                              }}
                            >
                              Eliminar
                            </button>
                            <button
                              className="button"
                              onClick={() => setDiscard("")}
                            >
                              Cancelar
                            </button>
                          </>
                        ) : (
                          <button
                            className="button"
                            disabled={disabled}
                            aria-label={"Descartar " + item.name}
                            onClick={() => setDiscard(id)}
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </details>
              )}

              {!claimed ? (
                <footer className="vault-decision">
                  <small>El cofre equipa una pieza al azar de tu clase.</small>
                  <button
                    className="button gold vault-open"
                    disabled={disabled || full || !game.treasureSlot}
                    onClick={() =>
                      command(
                        {
                          type: "OPEN_TREASURE",
                          potion: potionFull ? null : choice,
                        },
                        game.revision,
                      )
                    }
                  >
                    {pending?.action.type === "OPEN_TREASURE"
                      ? "Abriendo…"
                      : potionFull
                        ? "Abrir cofre sin poción"
                        : "Abrir mi cofre"}
                  </button>
                </footer>
              ) : (
                !needsVote && (
                  <footer className="vault-decision">
                    <small role="status">
                      {voting
                        ? "Esperando al grupo · Podés seguir preparándote"
                        : points > 0
                          ? "Si avanzás, guardás " +
                            (points === 1
                              ? "1 punto de talento"
                              : points + " puntos de talento")
                          : "Al confirmar ya no podés cambiar tu equipo."}
                    </small>
                    <button
                      className="button gold treasure-ready"
                      disabled={disabled || smithBusy || voting}
                      onClick={() =>
                        command({ type: "READY_ROOM" }, game.revision)
                      }
                    >
                      {smithBusy
                        ? "El herrero está trabajando…"
                        : voting
                          ? "Falta cerrar la votación"
                          : "Estoy listo"}
                      {!smithBusy && !voting && <ArrowRight size={18} />}
                    </button>
                  </footer>
                )
              )}
            </>
          )}
        </div>
      )}
      {ready && (
        <p className="vault-waiting">Estás listo · Esperando al grupo</p>
      )}
      {!player ? (
        <footer className="vault-table-footer">
          <TreasureProgress game={game} />
          {stop}
        </footer>
      ) : (
        ready && <TreasureProgress game={game} />
      )}
    </main>
  );
}
