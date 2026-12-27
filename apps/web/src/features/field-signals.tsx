import { useEffect, useRef, useState } from "react";
import { Crosshair, Flag, MapPin, TriangleAlert, X } from "lucide-react";
import type { GameView, PlayerView, SignalRequest } from "@umbral/protocol";
import { BattleMap, cellName, same } from "./battle-map";
import { signalLabels } from "./signal-labels";
import "./field-signals.css";

const icons = { target: Crosshair, rally: Flag, danger: TriangleAlert };
const choices = ["target", "rally", "danger"] as const;

export function SignalNotice({ game }: { game: GameView }) {
  const last = game.signals?.at(-1);
  if (!last) return null;
  const author = game.players.find((p) => p.id === last.playerId);
  const target =
    last.kind === "target" &&
    game.enemies.find((e) => e.hp > 0 && same(e, last));
  const Icon = icons[last.kind];
  return (
    <div className="signal-notice" data-signal={last.kind} role="status">
      <Icon size={17} aria-hidden />
      <span>
        {author?.name} · {signalLabels[last.kind]}
        {target && " · " + target.name}
      </span>
      <b>{cellName(last)}</b>
    </div>
  );
}

export function SignalButton({
  game,
  player,
  send,
  disabled,
}: {
  game: GameView;
  player: PlayerView;
  send: (input: SignalRequest) => void;
  disabled: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<SignalRequest["kind"]>("target");
  const [cooldown, setCooldown] = useState(false);
  useEffect(() => {
    if (!cooldown) return;
    const timer = window.setTimeout(() => setCooldown(false), 1100);
    return () => window.clearTimeout(timer);
  }, [cooldown]);
  const plan = game.plan!;
  return (
    <>
      <button
        className="signal-open"
        type="button"
        aria-label="Señalar en el mapa"
        aria-haspopup="dialog"
        disabled={disabled || cooldown}
        onClick={() => {
          setOpen(true);
          modal.current?.showModal();
        }}
      >
        <MapPin size={18} aria-hidden />
        Señal
      </button>
      <dialog
        className="signal-dialog"
        aria-label="Señalar en el mapa"
        ref={modal}
        onClose={() => setOpen(false)}
      >
        <form method="dialog">
          <strong>Señalar en el mapa</strong>
          <button aria-label="Cerrar señales">
            <X size={20} aria-hidden />
          </button>
        </form>
        <div className="signal-kinds">
          {choices.map((choice) => {
            const Icon = icons[choice];
            return (
              <button
                type="button"
                key={choice}
                data-signal={choice}
                aria-pressed={kind === choice}
                onClick={() => setKind(choice)}
              >
                <Icon size={18} aria-hidden />
                {signalLabels[choice]}
              </button>
            );
          })}
        </div>
        <p>
          {kind === "target"
            ? "Tocá un enemigo para marcarlo."
            : kind === "danger"
              ? "Tocá una casilla para advertir al grupo."
              : "Tocá el punto de encuentro del grupo."}
        </p>
        {open && (
          <BattleMap
            game={game}
            player={player}
            mark={{
              kind,
              send: (point) => {
                if (disabled || cooldown) return;
                send({ ...point, kind, since: plan.since });
                modal.current?.close();
                setCooldown(true);
              },
            }}
          />
        )}
        <small>La señal dura hasta 7 segundos. Conservás tu acción.</small>
      </dialog>
    </>
  );
}
