import { useEffect, useState } from "react";
import type { GameView, PlayerView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { playTableSound } from "../ui/table-sound";
import { rarityName } from "./gear-info";
import { TreasureActor } from "./treasure-actor";
import { routeLabels } from "./room-victory";

type Reveal = "closed" | "opening" | "lifting" | "shown";
const revealAt = 1750;
const finishAt = 3000;

export function treasureFor(game: GameView, player: PlayerView) {
  const d = game.dungeon!;
  if (!d.claimed.includes(player.id)) return;
  return game.items[`${player.id}:treasure:${game.stage}:${d.room}`];
}

// Mounting in an already-open room restores the final pose without playing
// the fanfare again. Incoming revisions of the same room keep their own timers.
export function useChestReveal(claimed: boolean, reduced: boolean): Reveal {
  const [phase, setPhase] = useState<Reveal>(claimed ? "shown" : "closed");
  const live = claimed && !reduced && phase !== "shown";
  useEffect(() => {
    if (!live) return;
    const lift = window.setTimeout(() => setPhase("lifting"), revealAt);
    const end = window.setTimeout(() => setPhase("shown"), finishAt);
    return () => {
      window.clearTimeout(lift);
      window.clearTimeout(end);
    };
  }, [live]);
  useEffect(() => {
    if (claimed && reduced) setPhase("shown");
  }, [claimed, reduced]);
  return !claimed
    ? "closed"
    : !live
      ? "shown"
      : phase === "lifting"
        ? "lifting"
        : "opening";
}

function Pedestal({
  game,
  player,
  preferences,
  soloPhase,
}: {
  game: GameView;
  player: PlayerView;
  preferences: Preferences;
  soloPhase?: Reveal;
}) {
  const d = game.dungeon!;
  const claimed = d.claimed.includes(player.id);
  const ready = d.ready.includes(player.id);
  const item = treasureFor(game, player);
  const online = game.onlinePlayerIds.includes(player.id);
  const tablePhase = useChestReveal(
    !soloPhase && claimed,
    preferences.reducedMotion,
  );
  const phase = soloPhase ?? tablePhase;
  const playing = phase === "opening" || phase === "lifting";
  const visible = phase === "lifting" || phase === "shown";
  const [sounded, setSounded] = useState(false);
  useEffect(() => {
    if (!soloPhase && !sounded && phase === "lifting") {
      playTableSound("loot", preferences);
      setSounded(true);
    }
  }, [phase, preferences, soloPhase, sounded]);
  const caption = visible
    ? (item?.name ?? "Tesoro recibido")
    : phase === "opening"
      ? "Abriendo…"
      : online
        ? "Cofre cerrado"
        : "Sin conexión";
  return (
    <div
      className="vault-pedestal"
      data-state={phase}
      data-rarity={visible ? item?.gear?.rarity : undefined}
    >
      <div className="vault-actor">
        <TreasureActor
          classId={player.classId}
          item={item}
          opened={claimed}
          playing={playing}
          reducedMotion={preferences.reducedMotion}
          moon={game.stage === 2}
        />
      </div>
      <div className="vault-plaque" aria-live="polite">
        <strong>{player.name}</strong>
        <span>{caption}</span>
        {!soloPhase && (
          <small data-ready={ready}>
            {ready
              ? "✓ Listo"
              : !online
                ? "Sin conexión"
                : visible
                  ? rarityName(item?.gear)
                  : "Nivel " + (player.progress?.level ?? 1)}
          </small>
        )}
      </div>
    </div>
  );
}

type SceneProps = {
  game: GameView;
  preferences: Preferences;
  solo?: { player: PlayerView; phase: Reveal };
};
export function TreasureScene({ game, preferences, solo }: SceneProps) {
  const d = game.dungeon!;
  const group = solo ? [solo.player] : game.players;
  const boss = d.room === 3;
  const title = boss ? "Tesoro del jefe" : "Sala del tesoro";
  return (
    <section
      className="vault-scene"
      aria-label={title}
      data-count={group.length}
    >
      <div className="vault-backdrop" aria-hidden="true" />
      <div className="vault-heading">
        <p className="vault-kicker">
          Nivel {game.stage} · Fase {d.room} de 3
        </p>
        <h1>{title}</h1>
        {!solo && (
          <p>
            {d.claimed.length === game.players.length
              ? "El grupo se prepara para avanzar"
              : "Cada viajero abre su cofre desde su celular"}
          </p>
        )}
      </div>
      <div className="vault-company">
        {group.map((player) => (
          <Pedestal
            key={player.id}
            game={game}
            player={player}
            preferences={preferences}
            soloPhase={solo?.phase}
          />
        ))}
      </div>
    </section>
  );
}

export function TreasureProgress({ game }: { game: GameView }) {
  const d = game.dungeon!;
  const next =
    d.room === 3
      ? game.stage === 3
        ? "Fin de la expedición"
        : game.stage === 2
          ? "Nivel 3 · Forjas del Abismo"
          : "Nivel 2 · Santuario de la Luna Sumergida"
      : "Fase " + (d.room + 1) + " · " + routeLabels(game.stage)[d.room];
  return (
    <div className="vault-progress" aria-live="polite">
      <div>
        <strong>
          {d.ready.length}/{game.players.length} listos
        </strong>
        <span>{next}</span>
      </div>
      <small>
        {game.stage === 3 && d.room === 3
          ? "Todos deben confirmar para ver el desenlace."
          : game.players.some((p) => p.boon === "fury" || p.boon === "bite")
            ? "El pacto y la mordida reducen la vida inicial al 75%."
            : "Al avanzar, todo el grupo recupera la vida."}
      </small>
    </div>
  );
}
