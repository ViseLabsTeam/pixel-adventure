import { useState } from "react";
import { ArrowRight, Trash2 } from "lucide-react";
import type { Session } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import type { Preferences } from "../ui/shared";
import { RoadStop } from "./road-stop";
import { GearDetails } from "./gear-info";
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
  const player = game.players.find((p) => p.id === session.playerId);
  const [choice, setChoice] = useState<(typeof potions)[number][0]>("potion");
  const [discard, setDiscard] = useState("");
  const ready = !!player && d.ready.includes(player.id);
  const claimed = !!player && d.claimed.includes(player.id);
  const phase = useChestReveal(claimed, preferences.reducedMotion);
  const revealing = phase === "opening" || phase === "lifting";
  const disabled = !connected || !!pending || animating || ready || revealing;
  const gear = player && treasureFor(game, player);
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
  return (
    <main
      className="treasure-room"
      data-player={!!player}
      data-moon={game.stage === 2}
      data-forge={game.stage === 3}
    >
      <TreasureScene
        game={game}
        preferences={preferences}
        solo={player ? { player, phase } : undefined}
      />
      {player && !ready && (
        <div className="vault-control">
          {revealing && (
            <p className="vault-revealing" role="status">
              {phase === "opening" ? "Abriendo tu cofre…" : "¡Tesoro obtenido!"}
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
              <small>El cofre equipa una pieza al azar de tu clase.</small>
            </section>
          )}
          {phase === "shown" && gear && (
            <section className="treasure-offer">
              <h2>{gear.name}</h2>
              <p>
                {gear.slot && player.equipment[gear.slot] === gear.id
                  ? "Pieza equipada"
                  : "En tu bolsa"}
              </p>
              <GearDetails
                item={gear}
                equipment={player.equipment}
                items={game.items}
              />
            </section>
          )}
          {!revealing && (
            <>
              {claimed && stop}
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
              {!!bag.length && (
                <details className="treasure-bag" open={full || undefined}>
                  <summary>Bolsa y pociones · Gestionar objetos</summary>
                  {bag.map((id) => {
                    const item = game.items[id];
                    return (
                      <div key={id}>
                        <span>
                          {player.rune === id && "✦ "}
                          {item.name}
                        </span>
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
                        {discard === id ? (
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

              {claimed && (
                <button
                  className="button gold treasure-ready"
                  disabled={disabled}
                  onClick={() => command({ type: "READY_ROOM" }, game.revision)}
                >
                  Estoy listo <ArrowRight size={18} />
                </button>
              )}
            </>
          )}
        </div>
      )}
      {ready && (
        <p className="vault-waiting">Estás listo · Esperando al grupo</p>
      )}
      <TreasureProgress game={game} />
      {!player && stop}
    </main>
  );
}
