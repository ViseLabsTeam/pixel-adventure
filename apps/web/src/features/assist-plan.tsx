import { useState } from "react";
import { Footprints, Shield, ShieldCheck } from "lucide-react";
import { classes } from "@umbral/content";
import type { BattleOrder, GameView, PlayerView } from "@umbral/protocol";
import { cellName } from "./battle-map";
import "./assist-plan.css";

type Assist = Extract<BattleOrder, { kind: "assist" }>;
export const assistNames = {
  guard: "Proteger",
  intercept: "Interceptar",
  boost: "Impulsar",
};
const modes = [
  {
    mode: "guard",
    Icon: Shield,
    text: "Repone hasta 8 de escudo. Dura hasta agotarse o cambiar de sala.",
  },
  {
    mode: "intercept",
    Icon: ShieldCheck,
    text: "Recibís el próximo golpe directo por tu aliado esta ronda. Mantenete a su lado.",
  },
  {
    mode: "boost",
    Icon: Footprints,
    text: "+2 pasos en la próxima ronda. No se acumula ni anula raíces.",
  },
] as const;

export function AssistPlan({
  game,
  player,
  disabled,
  back,
  send,
}: {
  game: GameView;
  player: PlayerView;
  disabled: boolean;
  back: () => void;
  send: (order: Assist) => void;
}) {
  const allies = game.players.filter(
    (p) => p.id !== player.id && p.hp > 0 && !p.crossed,
  );
  const available = (p: PlayerView) => game.plan?.assistTargets?.includes(p.id);
  const [id, select] = useState(allies.find(available)?.id);
  const [mode, choose] = useState<Assist["mode"]>();
  const ally = allies.find((p) => p.id === id && available(p));
  const adjacent =
    ally && Math.abs(ally.x - player.x) + Math.abs(ally.y - player.y) === 1;
  const blocked = (kind: Assist["mode"]) =>
    !ally ||
    (kind === "intercept" && !adjacent) ||
    (kind === "guard" && ally.comboShield === 8);
  return (
    <>
      <div className="plan-page plan-assist">
        <p className="plan-lead" role="status">
          {!allies.some(available)
            ? "Nadie a 3 pasos con línea de visión. Volvé y elegí otra orden."
            : "Apoyar usa tu ataque, sin gastar recurso. Elegí un aliado a 3 pasos o menos sin muros."}
        </p>
        <div
          className="assist-party"
          role="group"
          aria-label="Destinatario del apoyo"
        >
          {allies.map((p) => (
            <button
              type="button"
              key={p.id}
              disabled={!available(p)}
              aria-pressed={p === ally}
              onClick={() => {
                select(p.id);
                choose(undefined);
              }}
            >
              <img src={classes[p.classId].portrait} alt="" />
              <span>
                <b>
                  J{p.slot + 1} · {p.name}
                </b>
                {cellName(p)} · {available(p) ? p.hp + " PV" : "Sin alcance"}
              </span>
            </button>
          ))}
        </div>
        {modes.map(({ mode: kind, Icon, text }) => (
          <button
            type="button"
            key={kind}
            disabled={blocked(kind)}
            aria-pressed={mode === kind}
            onClick={() => choose(kind)}
          >
            <Icon size={25} />
            <span>
              <b>{assistNames[kind]}</b>
              {ally && blocked(kind)
                ? kind === "guard"
                  ? "El escudo está completo."
                  : "Requiere una casilla contigua en cruz."
                : text}
            </span>
          </button>
        ))}
      </div>
      <footer className="plan-actions">
        <button type="button" onClick={back}>
          Volver
        </button>
        <button
          type="button"
          className="plan-commit"
          disabled={disabled || !mode || blocked(mode)}
          onClick={() =>
            ally && mode && send({ kind: "assist", mode, targetId: ally.id })
          }
        >
          {mode && ally
            ? assistNames[mode] + " a " + ally.name
            : "Confirmar apoyo"}
        </button>
      </footer>
    </>
  );
}
