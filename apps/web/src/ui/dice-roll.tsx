import { useEffect, useRef, useState, type CSSProperties } from "react";
import { diceTimings } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { DieFace } from "./die-button-art";

type RollEvent = GameView["events"][number];
type Kind = "movement" | "d20" | "d6" | "attack";
const diceByKind = {
  movement: [6],
  d20: [20],
  d6: [6],
  attack: [20, 6],
} as const;

export function rollResult(
  event: RollEvent,
  dice: readonly number[],
  damage: boolean,
) {
  if (event.outcome === "dodge") return "¡Ataque esquivado!";
  if (event.kind === "ATTACK_MISS_ROLL" || event.kind === "MISS")
    return "¡Falló el ataque!";
  if (!event.dice?.length) return "Fallo";
  const values = event.dice
    .map((value, index) => `d${dice[index]}: ${value}`)
    .join(" · ");
  const critical = event.outcome === "critical" ? "¡Crítico! " : "";
  if (event.surprise)
    return `¡Sorpresa! ${values} · ${event.amount ?? 0} de daño`;
  return (
    critical + values + (damage ? ` · ${event.amount ?? 0} de daño final` : "")
  );
}

export function DiceRoll({
  speed = 1,
  event,
  kind,
  reveal,
  reducedMotion,
  onResolved,
}: {
  speed?: number;
  event: RollEvent;
  kind: Kind;
  reveal: boolean;
  reducedMotion: boolean;
  onResolved?: () => void;
}) {
  const dice = diceByKind[kind];
  const duration = (dice[0] === 6 ? diceTimings.d6 : diceTimings.d20) / speed;
  const [landed, setLanded] = useState<string>();
  const playing = !reducedMotion && landed !== event.id;
  const resolved = reveal && !playing;
  const notified = useRef<string | undefined>(undefined);
  const [failed, setFailed] = useState<number[]>([]);
  useEffect(() => {
    if (reducedMotion) {
      setLanded(event.id);
      return;
    }
    // El reloj no depende de la descarga de los GIF. La cara funciona sin red.
    const timer = window.setTimeout(() => setLanded(event.id), duration);
    return () => window.clearTimeout(timer);
  }, [event.id, duration, reducedMotion]);
  useEffect(() => {
    if (resolved && onResolved && notified.current !== event.id) {
      notified.current = event.id;
      onResolved();
    }
  }, [event.id, resolved, onResolved]);

  return (
    <div
      className={`dice-presentation gem-roll ${kind} ${playing ? "rolling" : resolved ? "resolved" : "waiting"}`}
      data-motion={!reducedMotion}
      data-outcome={resolved ? event.outcome : undefined}
      style={{ "--roll-duration": duration + "ms" } as CSSProperties}
      role="status"
      aria-live="polite"
    >
      <div className="dice-presentation-art" aria-hidden="true">
        {dice.map((sides, index) => {
          const value = resolved ? (event.dice?.[index] ?? "×") : undefined;
          const gif = playing && !failed.includes(sides);
          return (
            <span
              className="die-art"
              key={`${event.id}-${sides}`}
              data-sides={sides}
              data-value={value}
            >
              <span className="die-stage">
                {gif && (
                  <img
                    src={`/assets/dados/D${sides}.gif?roll=${encodeURIComponent(event.id)}`}
                    alt=""
                    onError={() =>
                      setFailed((previous) => [...previous, sides])
                    }
                  />
                )}
                <DieFace sides={sides} value={value} />
              </span>
              <small>D{sides}</small>
            </span>
          );
        })}
      </div>
      <strong>
        {resolved
          ? rollResult(event, dice, kind === "d6" || kind === "attack")
          : playing
            ? "Dados girando…"
            : kind === "movement"
              ? "Esperando el resultado de la tirada…"
              : "Esperando el resultado del ataque…"}
      </strong>
    </div>
  );
}
