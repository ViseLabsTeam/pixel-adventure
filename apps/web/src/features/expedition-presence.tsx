import { useEffect, useRef, useState } from "react";
import type { GameView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { travelerName } from "../ui/party";
import "./expedition-pause.css";

function missingPlayers(game: Pick<GameView, "onlinePlayerIds" | "players">) {
  return game.players.filter(
    (player) => !game.onlinePlayerIds.includes(player.id),
  );
}
export function missingNames(
  game: Pick<GameView, "onlinePlayerIds" | "players">,
) {
  return missingPlayers(game)
    .map((p) => travelerName(p, game.players.length))
    .join(", ");
}

type PauseMemory = { acknowledged: string[]; attempted?: number };
// Una reanudación manual acepta a los ausentes hasta que se reconecten.
// El servidor sigue validando cada pausa, incluso durante una ruleta.
export function checkAbsence(
  previous: PauseMemory,
  absent: string[],
  game: Pick<
    GameView,
    | "paused"
    | "revision"
    | "animationPending"
    | "storageError"
    | "wheel"
    | "turnDeadlineAt"
    | "serverNow"
  >,
  busy: boolean,
) {
  const acknowledged = game.paused
    ? absent
    : previous.acknowledged.filter((id) => absent.includes(id));
  if (absent.every((id) => acknowledged.includes(id)))
    return { memory: { acknowledged }, pause: false };
  const deadline = game.wheel?.endsAt ?? game.turnDeadlineAt;
  const pause =
    !!deadline &&
    deadline > game.serverNow &&
    !game.animationPending &&
    !game.storageError &&
    !busy &&
    game.revision !== previous.attempted;
  return {
    memory: {
      acknowledged,
      attempted: pause ? game.revision : previous.attempted,
    },
    pause,
  };
}

export function ExpeditionPresence({
  connection,
  host,
}: {
  connection: CampaignConnection;
  host: boolean;
}) {
  const { game, connected, animating, pending, command } = connection;
  const memory = useRef<PauseMemory>({ acknowledged: [] });
  const combat =
    game?.status === "ACTIVE" && game.dungeon && !game.dungeon.treasure;
  // Un snapshot puede llegar un render antes de que useCampaign active animating.
  const received = useRef<{ game: GameView; at: number } | null>(null);
  useEffect(() => {
    if (!host || !game || !connected) return;
    const absent = missingPlayers(game).map((p) => p.id);
    // Seguir las reconexiones en el tesoro y durante animaciones, incluso
    // cuando la pausa todavía no está habilitada.
    memory.current = checkAbsence(memory.current, absent, game, true).memory;
    if (received.current?.game !== game)
      received.current = { game, at: performance.now() };
    if (!combat || !absent.length || game.paused || pending || animating)
      return;
    const wait =
      game.animationUntil -
      game.serverNow -
      (performance.now() - received.current.at);
    const check = () => {
      const result = checkAbsence(memory.current, absent, game, false);
      memory.current = result.memory;
      if (result.pause) command({ type: "PAUSE" }, game.revision);
    };
    if (wait > 0) {
      const timer = window.setTimeout(check, Math.ceil(wait));
      return () => window.clearTimeout(timer);
    }
    check();
  }, [host, combat, connected, game, animating, pending, command]);
  if (!game || game.status !== "ACTIVE" || game.paused) return null;
  const names = connected ? missingNames(game) : "";
  if (connected && !names) return null;
  const canManage =
    host &&
    connected &&
    game.dungeon?.treasure &&
    game.onlinePlayerIds.length > 0 &&
    missingPlayers(game).some((p) => !game.dungeon!.ready.includes(p.id));
  return (
    <div className="expedition-absence">
      <span role="status">
        {connected
          ? "Sin conexión · " + names
          : "Se perdió la conexión con la mesa"}
      </span>
      {canManage && <ManageAbsence game={game} connection={connection} />}
    </div>
  );
}

function ManageAbsence({
  game,
  connection,
}: {
  game: GameView;
  connection: CampaignConnection;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [selected, setSelected] = useState("");
  const room = game.dungeon!;
  const candidates = missingPlayers(game).filter(
    (p) => !room.ready.includes(p.id),
  );
  const player = candidates.find((p) => p.id === selected);
  const needVote =
    game.abyss && game.abyss.wave % 10 === 0 && !game.abyss.votes.length;
  const { pending, animating, command } = connection;
  const waiting =
    !!pending || animating || game.storageError || game.animationPending;
  const hasVoted =
    game.abyss?.votes.some((v) => v.playerId === selected) ||
    game.roadStop?.council?.votes.some((v) => v.playerId === selected);
  useEffect(() => {
    if (!player) modal.current?.close();
  }, [player]);
  return (
    <>
      <button
        className="button absence-manage"
        type="button"
        disabled={waiting}
        onClick={() => {
          setSelected(candidates[0].id);
          modal.current?.showModal();
        }}
      >
        Gestionar ausencia
      </button>
      <dialog
        className="expedition-pause absence-confirm"
        ref={modal}
        aria-labelledby="absence-title"
      >
        <span>Descanso de la compañía</span>
        <h2 id="absence-title">Continuar sin un viajero</h2>
        <label>
          Viajero sin conexión
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            {candidates.map((p) => (
              <option key={p.id} value={p.id}>
                {travelerName(p, game.players.length)}
              </option>
            ))}
          </select>
        </label>
        <p>
          Quedará listo solo para este descanso. Podrá retomar su personaje al
          volver.
        </p>
        {!game.abyss && !room.claimed.includes(selected) && (
          <p>
            Se abrirá su cofre sin poción. Si no hay lugar para guardar la pieza
            anterior, recibirá solo las monedas.
          </p>
        )}
        {needVote ? (
          <p role="status">
            Para confirmar la ausencia, primero alguien debe votar una maldición
            desde su control.
          </p>
        ) : hasVoted ? (
          <p>Se conserva su voto.</p>
        ) : game.abyss ? (
          game.abyss.wave % 10 === 0 && (
            <p>Su voto pendiente queda fuera del recuento.</p>
          )
        ) : (
          game.roadStop && <p>En el Consejo cuenta como «Paso».</p>
        )}
        <button
          className="button"
          type="button"
          onClick={() => modal.current?.close()}
        >
          Cancelar
        </button>
        <button
          className="button gold"
          type="button"
          disabled={!player || waiting || needVote}
          onClick={() => {
            if (!player || waiting) return;
            modal.current?.close();
            command(
              { type: "READY_ABSENT", playerId: player.id },
              game.revision,
            );
          }}
        >
          Confirmar ausencia
        </button>
      </dialog>
    </>
  );
}
