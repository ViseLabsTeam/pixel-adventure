import { useEffect, useRef, useState } from "react";
import type { GameView } from "@umbral/protocol";
import "./room-victory.css";

type Room = NonNullable<GameView["dungeon"]>["room"];
export const victoryMs = 4200;
export function dungeonKey(game: GameView | null) {
  if (game?.status !== "ACTIVE" || !game.dungeon) return null;
  return [game.id, game.stage, game.dungeon.room].join("/");
}

// The interlude is local. Only clients that actually saw the fight play it.
// Socket refreshes and other players' commands must not restart the timer.
export function useRoomVictory(game: GameView | null) {
  const key = dungeonKey(game);
  const cleared = !!game?.dungeon?.treasure && !game.abyss;
  const [fought, setFought] = useState<string | null>(null);
  const visible = !!key && fought === key && cleared && !game?.animationPending;
  useEffect(() => {
    if (!cleared || !key) setFought(key);
    if (!visible) return;
    const timer = window.setTimeout(() => setFought(null), victoryMs);
    return () => window.clearTimeout(timer);
  }, [key, cleared, visible]);
  return visible;
}

export function routeLabels(stage: GameView["stage"]) {
  return stage === 3
    ? ["Las minas abandonadas", "La fundición infernal", "Varkhul"]
    : stage === 2
      ? ["El umbral lunar", "La arboleda", "Selene"]
      : ["Las ruinas", "La guardia", "Rey de los Goblins"];
}

export function afterRoom(stage: GameView["stage"], room: Room) {
  if (room === 3)
    return stage === 3
      ? "Expedición completada"
      : stage === 2
        ? "Próximo nivel · Las Forjas del Abismo"
        : "Próximo nivel · Santuario de la Luna Sumergida";
  return room === 2
    ? "Siguiente combate · " + routeLabels(stage)[2]
    : "Dos fases hasta completar el nivel";
}

function Emblem({ room }: { room: number }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      fill="currentColor"
    >
      {room === 1 ? (
        <g>
          {[false, true].map((flip) => (
            <g
              key={String(flip)}
              transform={flip ? "translate(32 0) scale(-1 1)" : ""}
            >
              <path d="M4 3h5v2h2v2h2v2h2v2h2v2h2v2h2v2h2v3h-4v-1h-2v-2h-2v-2h-2v-2h-2v-2H9V9H7V7H5V5H4Z" />
              <path d="M18 23h2v-2h2v-2h2v-2h2v4h-2v2h2v2h2v3h-4v-2h-2v-2h-2v2h-3v-3Z" />
            </g>
          ))}
        </g>
      ) : room === 2 ? (
        <g>
          <path d="M14 3h4v2h4v2h3v3h2v14h-2v2h-3v2h-4V17h3v-2h3v-2h-6v2h-4v-2H8v2h3v2h3v11h-4v-2H7v-2H5V10h2V7h3V5h4Z" />
          <path d="M15 5h2v8h-2zM8 19h2v4H8zm14 0h2v4h-2z" fill="#252029" />
        </g>
      ) : (
        <g>
          <path d="M6 3h2v2h3v2h2V5h2V2h2v3h2v2h2V5h3V3h2v5h-2v3H8V8H6Z" />
          <path d="M1 9h2v3h3v3h2v-2h16v2h2v-3h3V9h2v7h-2v3h-3v5h-4v4h-3v-3h-2v4h-2v-4h-2v3h-3v-4H6v-5H3v-3H1Z" />
          <path
            fill="#261a29"
            d="M8 16h3v2h3v4H9v-2H8zm16 0h-3v2h-3v4h5v-2h1z"
          />
        </g>
      )}
    </svg>
  );
}

export function PhasePath({
  stage,
  room,
}: {
  stage: GameView["stage"];
  room: Room;
}) {
  return (
    <ol className="phase-path" aria-label="Camino al jefe">
      {routeLabels(stage).map((name, i) => (
        <li
          key={name}
          data-state={
            i + 1 === room ? "cleared" : i + 1 < room ? "past" : "ahead"
          }
          aria-current={i + 1 === room ? "step" : undefined}
        >
          <div className="path-medal">
            <Emblem room={i + 1} />
            {i < room && <b aria-label="Superada">✓</b>}
          </div>
          <small>{i === 2 ? "JEFE" : "FASE " + (i + 1)}</small>
          <span>{name}</span>
        </li>
      ))}
    </ol>
  );
}

export function RoomVictory({ game }: { game: GameView }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    return () => modal.close();
  }, []);
  const room = game.dungeon!.room;
  return (
    <dialog
      ref={ref}
      className="room-victory"
      aria-labelledby="victory-title"
      onCancel={(e) => e.preventDefault()}
      style={{ animationDuration: victoryMs + "ms" }}
    >
      <div className="victory-plate">
        <p className="vault-kicker">
          Nivel {game.stage} ·{" "}
          {game.stage === 3
            ? "Forjas del Abismo"
            : game.stage === 2
              ? "Santuario de la Luna"
              : "Patio de las Ruinas"}
        </p>
        <h1 id="victory-title">¡Victoria!</h1>
        <p className="victory-sub">
          {room === 3
            ? routeLabels(game.stage)[2] + " ha caído"
            : "Fase " + room + " superada"}
        </p>
        <PhasePath stage={game.stage} room={room} />
        <p className="victory-next">{afterRoom(game.stage, room)}</p>
        <div className="victory-gate">Se abre la sala del tesoro</div>
      </div>
    </dialog>
  );
}
