import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { GameView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { travelerName } from "../ui/party";
import {
  configureTableSounds,
  playTableSound,
  stopTableSounds,
  tableSoundReady,
  unlockTableSound,
} from "../ui/table-sound";
import "./smith-feedback.css";

export const smithStrikes = [120, 560, 1000] as const;

export function newEngravings(
  previous: GameView | undefined,
  game: GameView,
): { playerId: string; choice: string }[] {
  if (
    !previous ||
    previous.id !== game.id ||
    previous.stage !== game.stage ||
    !game.dungeon?.treasure ||
    !previous.dungeon?.treasure ||
    previous.dungeon.room !== game.dungeon.room ||
    previous.revision >= game.revision
  )
    return [];
  if (game.abyss && previous.abyss?.wave === game.abyss.wave) {
    const past = previous.abyss.purchases;
    return game.abyss.purchases
      .slice(past.length)
      .filter((b) => b.service === "weapon" || b.service === "chest")
      .map(({ playerId, service }) => ({ playerId, choice: service }));
  }
  if (previous.roadStop?.kind !== "smith" || game.roadStop?.kind !== "smith")
    return [];
  const seen = new Set(previous.roadStop.deals.map((d) => d.playerId));
  return game.roadStop.deals.filter(
    (d) =>
      !seen.has(d.playerId) && (d.choice === "weapon" || d.choice === "chest"),
  );
}

function Anvil({ hit }: { hit: number }) {
  return (
    <svg viewBox="0 0 40 30" aria-hidden="true" shapeRendering="crispEdges">
      <path
        fill="#141025"
        d="M2 14h36v6h-7v2h-3v2h3v2h4v4H9v-4h4v-2h3v-3h-5v-1H8v-1H5v-2H2z"
      />
      <path
        fill="#5b607c"
        d="M4 15h33v4H26v6h4v2h4v2H10v-2h4v-2h3v-5h-6v-1H8v-1H5z"
      />
      <path fill="#282940" d="M17 17h20v2h-7v2h-4v4h-5v-4h-4zM12 28h22v1H12z" />
      <path fill="#b7bdd0" d="M4 15h33v1H4zM17 21h2v4h-2zM14 26h6v1h-6z" />
      <path fill="#ff6530" d="M12 13h17v2H12z" />
      <path fill="#ffe679" d="M13 13h12v1H13z" />
      <g key={hit} className={hit ? "smith-hammer" : "smith-windup"}>
        <path fill="#261623" d="M13 3h10v3h14v4H23v3H13z" />
        <path fill="#ae5936" d="M23 7h13v2H23z" />
        <path fill="#eaa350" d="M23 7h8v1h-8z" />
        <path fill="#6b7092" d="M14 4h8v8h-8z" />
        <path fill="#dee7ff" d="M14 4h8v1h-7v5h-1z" />
        <path fill="#ffbe56" d="M17 5h2v6h-2zM14 11h8v1h-8z" />
      </g>
    </svg>
  );
}

export function SmithFeedback({
  game,
  preferences,
  connected,
  isControl,
  onBusyChange,
}: {
  game: GameView;
  preferences: Preferences;
  connected: boolean;
  isControl: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const last = useRef(game);
  const recovering = useRef(!connected);
  const [queue, setQueue] = useState<ReturnType<typeof newEngravings>>([]);
  const [hit, setHit] = useState(0);
  const active = queue[0];
  useLayoutEffect(() => {
    if (!connected) {
      recovering.current = true;
      setQueue([]);
      setHit(0);
      return;
    }
    // El transporte se conecta antes de entregar el primer estado actualizado.
    if (last.current === game) return;
    const fresh = recovering.current ? [] : newEngravings(last.current, game);
    recovering.current = false;
    last.current = game;
    if (fresh.length) setQueue((current) => [...current, ...fresh]);
  }, [game, connected]);

  const busy = connected && !!active;
  useLayoutEffect(() => {
    if (!busy || !onBusyChange) return;
    onBusyChange(true);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);

  // En un control se usa su propio interruptor de sonido. La mesa ya desbloquea
  // el audio con los gestos del anfitrión.
  useEffect(() => {
    if (!isControl || !preferences.sound || !preferences.volume) return;
    configureTableSounds({ ...preferences, tableSound: true });
    const unlock = () => {
      if (!tableSoundReady()) void unlockTableSound();
    };
    if (navigator.userActivation?.hasBeenActive) unlock();
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("pointerup", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("pointerup", unlock);
      window.removeEventListener("keydown", unlock);
      stopTableSounds();
    };
  }, [isControl, preferences]);

  const strike = useEffectEvent((number: number) => {
    setHit(number);
    if (
      !(isControl ? preferences.sound : preferences.tableSound) ||
      !preferences.volume
    )
      return;
    playTableSound(
      "anvil",
      isControl
        ? { ...preferences, tableSound: preferences.sound }
        : preferences,
    );
  });
  useEffect(() => {
    if (!active || !connected) return;
    const timers = smithStrikes.map((ms, i) =>
      window.setTimeout(() => strike(i + 1), ms),
    );
    timers.push(
      window.setTimeout(() => {
        setHit(0);
        setQueue((current) => current.slice(1));
      }, 1550),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [active, connected]);

  const player = active && game.players.find((p) => p.id === active.playerId);
  if (!player || !connected) return null;
  return (
    <div
      className="smith-feedback"
      data-testid="smith-feedback"
      role="status"
      key={player.id}
    >
      <div className="smith-icon">
        <Anvil hit={preferences.reducedMotion ? 0 : hit} />
        {!!hit && !preferences.reducedMotion && (
          <div className="smith-sparks" key={hit} aria-hidden="true">
            {Array.from({ length: hit === 3 ? 20 : 14 }, (_, i) => (
              <i
                key={i}
                style={{ transform: `rotate(${i * 137 + hit * 29}deg)` }}
              />
            ))}
          </div>
        )}
      </div>
      <div>
        <b>{travelerName(player, game.players.length)}</b>
        <span>
          {active.choice === "weapon" ? "Arma" : "Pecho"} ·{" "}
          {hit === smithStrikes.length ? "Runa grabada" : "Grabando runa"}
        </span>
        <div className="smith-notches" aria-hidden>
          {smithStrikes.map((ms, i) => (
            <i key={ms} data-lit={hit > i} />
          ))}
        </div>
      </div>
    </div>
  );
}
