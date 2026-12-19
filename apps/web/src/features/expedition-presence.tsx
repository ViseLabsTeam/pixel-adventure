import { useEffect, useRef } from "react";
import type { GameView } from "@umbral/protocol";
import type { CampaignConnection } from "../connection/use-campaign";
import { travelerName } from "../ui/party";

export function missingPlayers(
  game: Pick<GameView, "onlinePlayerIds" | "players">,
) {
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
  return (
    <div className="expedition-absence" role="status">
      {connected
        ? "Sin conexión · " + names
        : "Se perdió la conexión con la mesa"}
    </div>
  );
}
