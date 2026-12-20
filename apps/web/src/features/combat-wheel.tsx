import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import type { GameView } from "@umbral/protocol";
import { travelerName } from "../ui/party";
import "./combat-wheel.css";

type Wheel = NonNullable<GameView["wheel"]>;

// Las tres vistas (mesa, control y práctica) usan el mismo arco.
export function wheelSectors(chance: number, counterChance = 0) {
  return {
    "--green-arc": chance + "%",
    ...(counterChance > 0 && {
      "--blue-start": (chance - counterChance) / 2 + "%",
      "--blue-end": (chance + counterChance) / 2 + "%",
      "--blue-center": chance / 200 + "turn",
    }),
  } as CSSProperties;
}

export function CombatWheel({
  game,
  wheel,
  wheelOrigin,
  onStop,
  onCancel,
  disabled,
  rejected,
}: {
  game: {
    serverNow: number;
    players: Pick<GameView["players"][number], "id" | "name" | "slot">[];
    enemies: Pick<GameView["enemies"][number], "id" | "name">[];
  };
  wheel: Wheel;
  wheelOrigin?: number;
  onStop?: (frameMs: number) => void;
  onCancel?: () => void;
  disabled?: boolean;
  rejected?: boolean;
}) {
  const { startsAt, endsAt, periodMs, offset, chance } = wheel;
  const origin = useMemo(
    () => wheelOrigin ?? performance.now() - game.serverNow,
    [game.serverNow, wheelOrigin],
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const pointer = useRef<HTMLDivElement>(null);
  const timeBar = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  const displayedMs = useRef(0);
  const [visible, setVisible] = useState(game.serverNow >= startsAt);
  const [stopped, setStopped] = useState(false);

  useLayoutEffect(() => {
    if (rejected && sent.current && performance.now() - origin < endsAt) {
      sent.current = false;
      setStopped(false);
    }
  }, [rejected, origin, endsAt]);

  useLayoutEffect(() => {
    if (!visible) {
      const timer = window.setTimeout(
        () => setVisible(true),
        Math.max(0, Math.ceil(startsAt + origin - performance.now())),
      );
      return () => window.clearTimeout(timer);
    }
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, [visible, startsAt, origin]);

  // Ambas pantallas se anclan al reloj del servidor. El puntero es sólo visual.
  useLayoutEffect(() => {
    if (!visible || stopped) return;
    let frame: number;
    const draw = () => {
      const now = performance.now() - origin;
      const elapsed = Math.floor(Math.max(0, Math.min(now, endsAt) - startsAt));
      displayedMs.current = elapsed;
      const turn = (elapsed / periodMs + offset / 1000) % 1;
      if (pointer.current)
        pointer.current.style.transform = `rotate(${turn}turn)`;
      if (timeBar.current)
        timeBar.current.style.transform = `scaleX(${1 - elapsed / (endsAt - startsAt)})`;
      if (now >= endsAt) setStopped(true);
      else frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [visible, stopped, origin, startsAt, endsAt, periodMs, offset]);

  if (!visible) return null;
  const stop = () => {
    const now = performance.now() - origin;
    if (!onStop || disabled || sent.current || now < startsAt || now >= endsAt)
      return;
    sent.current = true;
    setStopped(true);
    onStop(displayedMs.current);
  };
  const player = game.players.find((p) => p.id === wheel.playerId);
  const hero = player
    ? travelerName(player, game.players.length, true)
    : "Viajero";
  const enemy =
    game.enemies.find((e) => e.id === wheel.enemyId)?.name ?? "Enemigo";
  const dodge = wheel.kind === "dodge";
  const counterChance = dodge ? (wheel.counterChance ?? 0) : 0;
  const title = dodge ? "¡Esquivá!" : "¡Atacá!";
  const action = dodge ? "Esquive" : "Impacto";
  const details =
    dodge && wheel.ability === "ultimate" ? "Golpe fuerte" : action;
  const content = (
    <>
      <div className="wheel-heading">
        <strong>{onStop ? title : hero}</strong>
        <span>{onStop ? enemy : `${details} · ${enemy}`}</span>
      </div>
      <div className="wheel-dial" style={wheelSectors(chance, counterChance)}>
        <div className="wheel-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            shapeRendering="crispEdges"
          >
            {dodge ? (
              <>
                <path
                  fill="#ffe5a1"
                  d="M1 2h4V1h2V0h2v1h2v1h4v7h-1v2h-1v1h-1v1h-1v1H9v1H7v-1H5v-1H4v-1H3v-1H2V9H1Z"
                />
                <path
                  fill="#327871"
                  d="M3 4h3V3h4v1h3v5h-1v1h-1v1h-1v1H8v1H7v-1H6v-1H5v-1H4V9H3Z"
                />
                <path fill="#86f0c7" d="M4 5h3V4h1v7H7v-1H6V9H5V8H4Z" />
              </>
            ) : (
              <>
                <path
                  fill="#ffedc6"
                  d="M12 1h3v3h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H6V9H5V8h1V7h1V6h1V5h1V4h1V3h1V2h1Z"
                />
                <path
                  fill="#e7ad4e"
                  d="M2 7h2v1h1v1h1v1h1v1h1v1h1v2H7v-1H6v-1H5v1H4v1H3v1H1v-2h1v-1h1v-1h1v-1H3V9H2Z"
                />
                <path
                  fill="#fff3bc"
                  d="M3 2h1v1h1v1H4v1H3V4H2V3h1Zm9 9h1v1h1v1h-1v1h-1v-1h-1v-1h1Z"
                />
              </>
            )}
          </svg>
          <strong>{chance}%</strong>
          <span>{action}</span>
          {counterChance > 0 && (
            <b
              className="wheel-counter"
              aria-label={`Contraataque en azul, ${counterChance}% de la vuelta`}
            >
              ◆ {counterChance}% contra
            </b>
          )}
        </div>
        <div className="wheel-pointer" ref={pointer} aria-hidden="true" />
      </div>
      <div className="wheel-timer" aria-hidden="true">
        <div ref={timeBar} />
      </div>
    </>
  );
  if (!onStop) {
    return (
      <aside
        className="combat-wheel combat-wheel--mini"
        aria-label={`${action} de ${hero}`}
      >
        {content}
      </aside>
    );
  }
  return (
    <dialog
      className="combat-wheel"
      ref={dialog}
      aria-label={`${title} ${enemy}`}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onCancel?.();
      }}
      onKeyDown={(event) => {
        if (event.code === "Space" || event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) stop();
        }
      }}
    >
      {content}
      <p>
        {dodge && wheel.ability === "ultimate" && <b>¡Golpe fuerte! </b>}
        {counterChance > 0 ? (
          <>
            <em>Verde</em> para esquivar.
            <span className="wheel-counter-tip">
              ◆ Azul para esquivar y contraatacar.
            </span>
          </>
        ) : dodge ? (
          <>
            Frená en <em>verde</em> para esquivar. Sin contraataque.
          </>
        ) : (
          <>
            Frená la aguja en el <em>verde</em>.
          </>
        )}
      </p>
      <button
        type="button"
        className="wheel-stop"
        disabled={disabled || stopped}
        aria-keyshortcuts="Space Enter"
        onPointerDown={(event) => {
          if (event.isPrimary && event.button === 0) stop();
        }}
        onClick={stop}
      >
        {stopped ? "Resolviendo…" : "Detener"}
      </button>
    </dialog>
  );
}
