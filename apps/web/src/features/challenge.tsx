import { useEffect, useId, useRef, useState } from "react";
import type { Challenge, GameView } from "@umbral/protocol";
import "./challenge.css";

const levels = {
  tontin: ["Tontín", "Un paseo para quienes quieren llegar rápido al tesoro."],
  historia: [
    "Historia",
    "Para aprender en campaña. Rivales con 25% menos de vida y −2 al ataque.",
  ],
  normal: [
    "Normal",
    "La aventura clásica. La fuerza rival se ajusta al grupo.",
  ],
  dificil: ["Difícil", "Un enemigo extra en cada sala, incluso junto al jefe."],
  descabellado: [
    "Descabellado",
    "Un rival extra por sala. Enemigos con +25% de vida y +3 de daño.",
  ],
  hardcore: [
    "Hardcore",
    "Como Descabellado. Si cae un héroe, se termina la partida para todos.",
  ],
} as const satisfies Record<Challenge, readonly [string, string]>;

export function challengeName(challenge: Challenge = "normal") {
  return levels[challenge][0];
}

// Emblemas en una cuadrícula de 16 × 16 para el selector y la sala de espera.
function Emblem({ level }: { level: Challenge }) {
  const sword = (
    <g>
      <path d="M11 1h4v4h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7v-2H5V8h1V7h1V6h1V5h1V4h1V3h1Z" />
      <path
        fill="#fff8cf"
        d="M13 2h1v1h-1v1h-1v1h-1v1h-1v1H9v1H8v1H7V8h1V7h1V6h1V5h1V4h1V3h1Z"
      />
      <path
        fill="#c08b4a"
        d="M3 7h2v1h1v1h1v1h1v1h1v2H7v-1H6v-1H5v-1H4V9H3ZM4 11h1v1H4v1H3v1H2v-2h1v-1Z"
      />
      <path fill="#ffe3a1" d="M1 13h2v2H1ZM5 9h2v2H5Z" />
    </g>
  );
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      {level === "historia" ? (
        <>
          <path fill="currentColor" d="M1 3h5v1h4V3h5v10h-5v1H6v-1H1z" />
          <path
            fill="#214047"
            d="M7 4h2v9H7zM2 6h4v1H2zm8 0h4v1h-4zM2 9h4v1H2zm8 0h4v1h-4z"
          />
        </>
      ) : level === "tontin" ? (
        <>
          <path d="M11 2h4v4h-1v2h-1v2h-2v1H9v1H4V7h1V5h2V4h2V3h2Z" />
          <path
            fill="#fff1af"
            d="M12 4h1v1h-1v1h-1v1h-1v1H9v1H8v1H7v1H6v1H5v1H4v1H2v-1h1v-1h1v-1h1v-1h1V9h1V8h1V7h1V6h1V5h2Z"
          />
        </>
      ) : level === "normal" || level === "dificil" ? (
        <>
          {level === "dificil" && (
            <g transform="translate(16 0) scale(-1 1)">{sword}</g>
          )}
          {sword}
        </>
      ) : (
        <>
          {level === "hardcore" && (
            <path
              fill="#f5ce75"
              d="M2 0h1v1h1v1h2V1h1V0h2v1h1v1h2V1h1V0h1v3h-1v2H3V3H2Z"
            />
          )}
          <path d="M5 4h6v1h2v1h1v5h-1v1h-2v3H5v-3H3v-1H2V6h1V5h2Z" />
          <path
            fill="#281722"
            d="M4 7h1v1h2v2H4Zm8 0h-1v1H9v2h3ZM7 11h2v1H7ZM6 13h1v2H6Zm3 0h1v2H9Z"
          />
        </>
      )}
    </svg>
  );
}

export function ChallengePicker({
  value,
  abyss = false,
  onChange,
  disabled,
}: {
  value: Challenge;
  abyss?: boolean;
  onChange: (choice: Challenge) => void;
  disabled: boolean;
}) {
  const id = useId();
  return (
    <fieldset
      className="challenge-picker"
      disabled={disabled}
      aria-describedby={id}
    >
      <legend>Nivel de dificultad</legend>
      <div className="challenge-options">
        {(Object.keys(levels) as Challenge[])
          .filter((level) => !abyss || level !== "historia")
          .map((level) => (
            <label
              className="challenge-option"
              key={level}
              data-challenge={level}
            >
              <input
                type="radio"
                name="challenge"
                checked={level === value}
                value={level}
                onChange={() => onChange(level)}
              />
              <span>
                <Emblem level={level} />
                {challengeName(level)}
              </span>
            </label>
          ))}
      </div>
      <div id={id} aria-live="polite">
        {levels[value][1]}
      </div>
    </fieldset>
  );
}

export function ChallengeBadge({
  challenge = "normal",
}: {
  challenge?: Challenge;
}) {
  return (
    <span className="challenge-badge" data-challenge={challenge}>
      <Emblem level={challenge} /> Dificultad · {challengeName(challenge)}
    </span>
  );
}

export function TrickIntro({ game }: { game: GameView }) {
  const until = game.trickUntil;
  const dialog = useRef<HTMLDialogElement>(null);
  const [finished, setFinished] = useState<number>();
  const show =
    game.status === "ACTIVE" &&
    game.dungeon?.challenge === "tontin" &&
    until !== undefined &&
    until > game.serverNow &&
    until !== finished;
  useEffect(() => {
    if (!show) return;
    const modal = dialog.current!;
    modal.showModal();
    return () => modal.close();
  }, [show]);
  useEffect(() => {
    if (!show) return;
    const timer = window.setTimeout(
      () => setFinished(until),
      until - game.serverNow,
    );
    return () => window.clearTimeout(timer);
  }, [show, until, game.serverNow]);
  if (!show) return null;
  return (
    <dialog
      ref={dialog}
      className="trick-intro"
      aria-labelledby="trick-title"
      onCancel={(e) => e.preventDefault()}
    >
      <div className="trick-portrait">
        <img src="/assets/maestro/maestro.PNG" alt="" />
        <span>El Anfitrión</span>
      </div>
      <h2 id="trick-title">¡Cayeron, tontines!</h2>
      <p>«¿Querían un paseo? ¡Les guardé la sala más difícil de todas!»</p>
      <strong>Más brutal que Hardcore</strong>
      <div>+2 enemigos por sala · +50% de vida · +5 de daño</div>
      <b>Si cae uno, pierden todos.</b>
    </dialog>
  );
}
