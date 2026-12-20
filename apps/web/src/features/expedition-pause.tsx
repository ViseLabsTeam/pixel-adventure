import { Pause, Play, Hourglass } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import type { CampaignConnection } from "../connection/use-campaign";
import { challengeName } from "./challenge";
import { missingNames } from "./expedition-presence";
import "./expedition-pause.css";

export function PauseButton({
  connection,
}: {
  connection: CampaignConnection;
}) {
  const { game } = connection;
  if (!game?.dungeon || game.dungeon.treasure || game.status !== "ACTIVE")
    return null;
  return (
    <button
      className="table-menu-toggle icon-button"
      aria-label="Pausar partida"
      title={
        connection.animating
          ? "Esperá a que termine la animación"
          : "Pausar partida"
      }
      disabled={
        !!connection.pending ||
        connection.animating ||
        game.paused ||
        !connection.connected ||
        game.storageError
      }
      onClick={() => connection.command({ type: "PAUSE" }, game.revision)}
    >
      <Pause size={18} />
    </button>
  );
}

export function ExpeditionPause({
  connection,
  host,
}: {
  connection: CampaignConnection;
  host: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const node = modal.current;
    node?.showModal();
    return () => node?.close();
  }, []);
  const { game, error, pending, connected } = connection;
  if (!game) return null;
  const missing = connected && missingNames(game);
  return (
    <dialog
      aria-labelledby="pause-title"
      className="expedition-pause"
      ref={modal}
      onCancel={(e) => e.preventDefault()}
    >
      <span>
        {challengeName(game.dungeon?.challenge)} · Nivel {game.stage} · Fase{" "}
        {game.dungeon?.room}
      </span>
      <h1 id="pause-title">Partida en pausa</h1>
      <div role="status" className="pause-absences">
        {missing && <>Sin conexión · {missing}</>}
      </div>
      <p>
        <Hourglass size={18} aria-hidden />
        {game.wheel ? "Ruleta" : game.plan ? "Etapa" : "Turno"} ·{" "}
        {(game.turnRemainingMs / 1000).toLocaleString("es-AR", {
          maximumFractionDigits: 1,
        })}{" "}
        s restantes
      </p>
      {error || !connected || game.storageError ? (
        <>
          <p role="alert">{error || "Reconectando con la mesa…"}</p>
          {connected && (
            <button className="button" onClick={connection.retry}>
              Reintentar
            </button>
          )}
        </>
      ) : null}
      {host ? (
        <button
          autoFocus
          className="button gold"
          disabled={!connected || game.storageError || !!pending}
          onClick={() => connection.command({ type: "RESUME" }, game.revision)}
        >
          <Play size={17} aria-hidden /> Reanudar partida
        </button>
      ) : (
        <p>Esperá a que el anfitrión reanude la partida.</p>
      )}
    </dialog>
  );
}
