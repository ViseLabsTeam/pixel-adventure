import { travelerName } from "../ui/party";
import { useCallback, useEffect, useRef, useState } from "react";
import type { GameView, PlayerView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { Volume2 } from "lucide-react";
import {
  playTableSound,
  tableSoundReady,
  unlockTableSound,
} from "../ui/table-sound";
import { rarityName } from "./gear-info";
import { Council } from "./council";
import { MimicActor, mimicTiming, mimicFor, type Cue } from "./mimic";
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
export function useChestReveal(
  claimed: boolean,
  reduced: boolean,
  timing = { reveal: revealAt, end: finishAt },
): Reveal {
  const [phase, setPhase] = useState<Reveal>(claimed ? "shown" : "closed");
  const live = claimed && !reduced && phase !== "shown";
  useEffect(() => {
    if (!live) return;
    const lift = window.setTimeout(() => setPhase("lifting"), timing.reveal);
    const end = window.setTimeout(() => setPhase("shown"), timing.end);
    return () => {
      window.clearTimeout(lift);
      window.clearTimeout(end);
    };
  }, [live, timing.reveal, timing.end]);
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
  cue,
}: {
  game: GameView;
  player: PlayerView;
  preferences: Preferences;
  cue: Cue;
}) {
  const d = game.dungeon!;
  const claimed = d.claimed.includes(player.id);
  const ready = d.ready.includes(player.id);
  const item = treasureFor(game, player);
  const council = game.roadStop?.council;
  const ballot = council?.votes.find((v) => v.playerId === player.id);
  const online = game.onlinePlayerIds.includes(player.id);
  const mimic = mimicFor(game, player);
  const [restored] = useState(!!mimic);
  const mimicPhase = useChestReveal(
    !!mimic,
    preferences.reducedMotion,
    mimicTiming,
  );
  const phase = useChestReveal(claimed, preferences.reducedMotion);
  const active = !!mimic && mimicPhase !== "shown";
  const suspense = mimicPhase === "opening";
  const playing = phase === "opening" || phase === "lifting";
  const visible = phase === "lifting" || phase === "shown";
  useEffect(() => {
    if (phase === "lifting") cue("loot");
  }, [phase, cue]);
  const caption = mimic
    ? suspense
      ? "Algo se mueve…"
      : mimic.bitten
        ? "¡Mordida!"
        : (mimic.weapon?.name ?? mimic.result)
    : visible
      ? (item?.name ?? "Tesoro recibido")
      : phase === "opening"
        ? "Abriendo…"
        : online
          ? "Cofre cerrado"
          : "Sin conexión";
  return (
    <div
      className="vault-pedestal"
      data-state={mimic ? mimicPhase : phase}
      data-mimic={
        mimic
          ? suspense
            ? "waking"
            : mimic.bitten
              ? "bite"
              : "win"
          : undefined
      }
      data-duel={active || undefined}
      data-rarity={mimic ? undefined : visible ? item?.gear?.rarity : undefined}
    >
      <div className="vault-actor">
        {mimic ? (
          <MimicActor
            player={player}
            outcome={mimic}
            initial={restored}
            moon={game.stage === 2}
            reduced={preferences.reducedMotion}
            cue={cue}
          />
        ) : (
          <TreasureActor
            classId={player.classId}
            item={item}
            opened={claimed}
            playing={playing}
            reducedMotion={preferences.reducedMotion}
            moon={game.stage === 2}
          />
        )}
      </div>
      <div className="vault-plaque" aria-live="polite">
        {council && visible && !active && !ready && !council.result && (
          <b className="council-ballot" data-choice={ballot?.accept}>
            {ballot ? (ballot.accept ? "Sí" : "No") : "Sin votar"}
          </b>
        )}
        <strong>{travelerName(player, game.players.length)}</strong>
        <span>{caption}</span>
        <small data-ready={ready}>
          {active && suspense
            ? "Cofre mimético"
            : ready
              ? "✓ Listo"
              : mimic
                ? mimic.bitten
                  ? `${arrivalPercent(game, player)}% de vida al avanzar`
                  : "Arma legendaria"
                : !online
                  ? "Sin conexión"
                  : visible
                    ? rarityName(item?.gear)
                    : "Nivel " + (player.progress?.level ?? 1)}
        </small>
      </div>
    </div>
  );
}

type SceneProps = {
  game: GameView;
  preferences: Preferences;
};
export function TreasureScene({ game, preferences }: SceneProps) {
  const d = game.dungeon!;
  const group = game.players;
  const [audioReady, setAudioReady] = useState(tableSoundReady);
  useEffect(() => {
    if (audioReady || !preferences.tableSound || !preferences.volume) return;
    const refresh = () => setAudioReady(tableSoundReady());
    window.addEventListener("click", refresh);
    window.addEventListener("keyup", refresh);
    return () => {
      window.removeEventListener("click", refresh);
      window.removeEventListener("keyup", refresh);
    };
  }, [audioReady, preferences.tableSound, preferences.volume]);
  const lastCue = useRef(new Map<string, number>());
  const prefs = useRef(preferences);
  useEffect(() => {
    prefs.current = preferences;
  }, [preferences]);
  // Varias aperturas a la vez comparten un mismo golpe de sonido.
  const cue = useCallback<Cue>((kind) => {
    const now = performance.now();
    if (now - (lastCue.current.get(kind) ?? -Infinity) < 100) return;
    lastCue.current.set(kind, now);
    playTableSound(kind, prefs.current);
  }, []);
  const boss = d.room === 3;
  const title = boss ? "Tesoro del jefe" : "Sala del tesoro";
  return (
    <section
      className="vault-scene"
      aria-label={title}
      data-count={group.length}
    >
      <div className="vault-backdrop" aria-hidden="true" />
      {preferences.tableSound && preferences.volume > 0 && !audioReady && (
        <button
          type="button"
          className="button vault-audio"
          onClick={() => void unlockTableSound().then(setAudioReady)}
        >
          <Volume2 size={18} aria-hidden="true" /> Activar sonido
        </button>
      )}
      {game.roadStop?.council &&
      (game.roadStop.council.votes.length > 0 ||
        d.claimed.length === group.length) ? (
        <Council game={game} />
      ) : (
        <div className="vault-heading">
          <p className="vault-kicker">
            Nivel {game.stage} · Fase {d.room} de 3
          </p>
          <h1>{title}</h1>

          <p>
            {d.claimed.length === game.players.length
              ? "El grupo se prepara para avanzar"
              : "Cada viajero abre su cofre desde su celular"}
          </p>
        </div>
      )}
      {game.roadStop?.kind === "mimic" && (
        <div className="vault-heading mimic-heading" aria-hidden="true">
          <p className="vault-kicker">ENCUENTRO · ENTRE FASES</p>
          <h1>¡Cofre mimético!</h1>
          <p>Arma legendaria o mordida</p>
        </div>
      )}
      <div className="vault-company">
        {group.map((player) => (
          <Pedestal
            key={player.id}
            game={game}
            player={player}
            preferences={preferences}
            cue={cue}
          />
        ))}
      </div>
    </section>
  );
}

export function arrivalPercent(game: GameView, player: PlayerView) {
  const c = game.roadStop?.council;
  const pact =
    c?.result === "passed" && (c.kind === "curse" || c.kind === "altar");
  if (!game.tactical)
    return pact || player.boon === "fury" || player.boon === "bite" ? 75 : 100;
  const personal =
    player.boon === "bite" ? 45 : player.boon === "fury" ? 60 : 100;
  return pact ? (personal * 60) / 100 : personal;
}

export function TreasureProgress({ game }: { game: GameView }) {
  const d = game.dungeon!;
  const percents = game.players.map((p) => arrivalPercent(game, p));
  const lowest = Math.min(...percents);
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
          : game.roadStop?.kind === "mimic"
            ? game.tactical
              ? "Una mordida deja el 45% de vida, o el 27% si hay pacto grupal."
              : "Si te muerde, empezás la fase con el 75% de vida."
            : lowest === 100
              ? "Al avanzar, todo el grupo recupera la vida."
              : percents.every((n) => n === lowest)
                ? `Todo el grupo entra con el ${lowest}% de vida.`
                : `Vida al entrar · Entre ${lowest}% y ${Math.max(...percents)}% según los riesgos de cada viajero.`}
      </small>
    </div>
  );
}
