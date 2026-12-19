import { useRef } from "react";
import { HeartPulse } from "lucide-react";
import { classes } from "@umbral/content";
import type { GameView, PlayerView } from "@umbral/protocol";
import { travelerName } from "../ui/party";
import "./rescue.css";

type RescueProps = {
  game: GameView;
  player: PlayerView;
  enabled: boolean;
  revive: (targetId: string, revision: number) => void;
};

function separation(player: PlayerView, target: PlayerView) {
  return Math.abs(target.x - player.x) + Math.abs(target.y - player.y);
}

function direction(player: PlayerView, target: PlayerView) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  return (
    [
      dx && (dx > 0 ? "→ " : "← ") + Math.abs(dx),
      dy && (dy > 0 ? "↓ " : "↑ ") + Math.abs(dy),
    ]
      .filter(Boolean)
      .join("  ") || "En tu casilla"
  );
}

export function Rescue({ game, player, enabled, revive }: RescueProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const fallen = game.players.filter((p) => p.hp === 0 && !p.crossed);
  const canReach = fallen.some((p) => separation(player, p) <= 1);
  const active = game.activePlayerId === player.id;
  const blocked = !player.hp
    ? "Pedí ayuda a un compañero. Volvés al juego cuando te auxilien o al pasar de fase."
    : !active
      ? "Podés ayudar en tu turno."
      : game.pendingAttack
        ? "Terminá tu ataque pendiente."
        : game.actionUsed
          ? "Ya usaste tu acción."
          : "";
  return (
    <>
      <button
        type="button"
        className="rescue-toggle"
        aria-haspopup="dialog"
        data-ready={canReach && enabled && !blocked}
        onClick={() => dialog.current?.showModal()}
      >
        <HeartPulse size={17} aria-hidden="true" />
        {!player.hp
          ? "Caíste"
          : canReach && !blocked
            ? "Auxiliar"
            : "Caídos"} · {fallen.length}
      </button>
      <dialog
        className="rescue-dialog"
        ref={dialog}
        aria-labelledby="rescue-title"
      >
        <form method="dialog">
          <h2 id="rescue-title">Auxilio</h2>
          <button className="button">Cerrar</button>
        </form>
        <p>Acercate a la cruz verde o a una casilla vecina, sin diagonales.</p>
        <p>
          <b>Cuesta tu acción</b> y termina el movimiento. El aliado recupera el
          30 % de su vida máxima y conserva su lugar en la ronda.
        </p>
        {blocked && <p role="status">{blocked}</p>}
        {fallen.map((ally) => {
          const near = separation(player, ally) <= 1;
          const hp = Math.ceil(ally.stats.maxHp * 0.3);
          const name = travelerName(ally, game.players.length);
          return (
            <button
              type="button"
              key={ally.id}
              className="rescue-ally"
              disabled={!near || !enabled || !!blocked}
              onClick={() => {
                dialog.current?.close();
                revive(ally.id, game.revision);
              }}
            >
              <img src={classes[ally.classId].portrait} alt="" />
              <span>
                <strong>{name}</strong>
                <small>
                  {classes[ally.classId].name} · {direction(player, ally)}
                </small>
              </span>
              <b>
                {near ? "Revivir" : "Acercate"}
                <small>+{hp} PV</small>
              </b>
            </button>
          );
        })}
      </dialog>
    </>
  );
}
