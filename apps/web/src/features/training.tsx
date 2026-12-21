import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { BookOpen, Crosshair, FlaskConical, X } from "lucide-react";
import { classes } from "@umbral/content";
import { CombatWheel, wheelSectors } from "./combat-wheel";
import {
  practiceFeedback,
  trainingWheel,
  type TrainingOptions,
} from "./training-wheel";
import "./training.css";

type Mode = "guide" | "practice";
const baseline: TrainingOptions = {
  kind: "attack",
  room: 1,
  distance: 3,
  strong: false,
};
const example = {
  serverNow: 0,
  players: [],
  enemies: [{ id: "dummy", name: "Blanco de práctica" }],
};
const steps = [
  [
    "Tu primer turno",
    "En expedición todos eligen a la vez. Tenés 20 s para ubicarte y otros 20 s para atacar. Esta práctica de dados usa el movimiento clásico y podés ir a tu ritmo.",
  ],
  [
    "Avanzá dos pasos",
    "En esta práctica salió 2 en el D6. En una expedición nueva elegís directamente una casilla a cuatro pasos o menos. Cuidado con las trampas ocultas.",
  ],
  [
    "Elegí tu objetivo",
    "La arquera alcanza hasta tres casillas. Seleccioná el blanco que está frente a vos.",
  ],
  [
    "Soltá la flecha",
    "En la partida confirmás tu ataque. Cuando todos estén listos, se resuelven en orden. Frená tu ruleta en verde para acertar.",
  ],
  [
    "Esquivá el ataque",
    "Frená en verde para esquivar. Si acertás en el centro azul, también contraatacás. A una casilla gira más rápido y el margen se achica.",
  ],
  [
    "Visitá el inventario",
    "Un aliado te avisa que estás envenenada. ¿Qué poción elimina el veneno?",
  ],
  [
    "¡Lista para la aventura!",
    "Pureza quita veneno y raíces. Tras cada combate, abrí tu cofre, equipá el botín y elegí tus talentos. Al completar dos fases llega el jefe.",
  ],
] as const;

export function PracticeButtons({
  onOpenChange,
}: {
  onOpenChange?: (open: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>();
  function changeMode(next?: Mode) {
    setMode(next);
    onOpenChange?.(!!next);
  }
  return (
    <>
      <div className="training-links">
        <button type="button" onClick={() => changeMode("guide")}>
          <BookOpen size={17} aria-hidden /> Cómo jugar
        </button>
        <button type="button" onClick={() => changeMode("practice")}>
          <Crosshair size={17} aria-hidden /> Entrenar ruletas
        </button>
        <a href="/laboratorio">
          <FlaskConical size={17} aria-hidden /> Laboratorio de combate
        </a>
      </div>
      {mode && (
        <Training
          key={mode}
          mode={mode}
          onClose={() => changeMode()}
          onTrain={() => changeMode("practice")}
        />
      )}
    </>
  );
}

function Range({
  distance,
  select,
}: {
  distance: number;
  select?: () => void;
}) {
  const target = (
    <svg aria-hidden="true" viewBox="0 0 24 30" shapeRendering="crispEdges">
      <path
        fill="#5c341f"
        d="M10 12h4v8h2v3h2v3h2v3h-5v-3h-2v-3h-2v3H9v3H4v-3h2v-3h2v-3h2Z"
      />
      <path
        fill="#b98142"
        d="M10 19h4v2h-4zm-2 3h2v2H8zm6 0h2v2h-2zM6 25h2v2H6zm10 0h2v2h-2z"
      />
      <path
        fill="#532733"
        d="M8 1h8v2h4v3h2v10h-2v3h-4v2H8v-2H4v-3H2V6h2V3h4Z"
      />
      {[9, 7, 5, 3, 1].map((r, i) => (
        <circle
          key={r}
          cx="12"
          cy="10"
          r={r}
          fill={i % 2 ? "#bf3933" : "#ffe3a5"}
        />
      ))}
    </svg>
  );
  return (
    <div
      className="training-range"
      style={{ "--gap": distance } as CSSProperties}
    >
      <img alt="Arquera" src={classes.archer.portrait} />
      {select ? (
        <button type="button" aria-label="Elegir blanco" onClick={select}>
          {target}
        </button>
      ) : (
        <span>{target}</span>
      )}
      <b>
        {distance} {distance === 1 ? "casilla" : "casillas"}
      </b>
    </div>
  );
}

function Options({
  value,
  update,
}: {
  value: TrainingOptions;
  update: (v: TrainingOptions) => void;
}) {
  return (
    <>
      <div className="training-row" role="group" aria-label="Ruleta">
        <span>Ruleta</span>
        {(["attack", "dodge"] as const).map((kind) => (
          <button
            type="button"
            key={kind}
            aria-pressed={value.kind === kind}
            onClick={() => update({ ...value, kind })}
          >
            {kind === "attack" ? "Ataque" : "Esquive"}
          </button>
        ))}
      </div>
      {(["room", "distance"] as const).map((k) => (
        <div
          key={k}
          className="training-row"
          role="group"
          aria-label={k === "room" ? "Fase" : "Distancia en casillas"}
        >
          <span>{k === "room" ? "Fase" : "Distancia"}</span>
          {([1, 2, 3] as const).map((n) => (
            <button
              type="button"
              key={n}
              aria-pressed={value[k] === n}
              onClick={() => update({ ...value, [k]: n })}
            >
              {k === "room" && n === 3 ? "Jefe" : n}
            </button>
          ))}
        </div>
      ))}
      {value.room === 3 && value.kind === "dodge" && (
        <label className="training-strong">
          <input
            type="checkbox"
            checked={value.strong}
            onChange={(e) => update({ ...value, strong: e.target.checked })}
          />
          Golpe fuerte del jefe a media vida
        </label>
      )}
    </>
  );
}

export function Training({
  mode,
  onClose,
  onTrain,
}: {
  mode: Mode;
  onClose: () => void;
  onTrain: () => void;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const guided = mode === "guide";
  const [step, setStep] = useState(0);
  const [distance, setDistance] = useState(5);
  const [options, setOptions] = useState(baseline);
  const settings: TrainingOptions = guided
    ? { ...baseline, kind: step === 4 ? "dodge" : "attack" }
    : options;
  const [message, setMessage] = useState("");
  const [last, setLast] = useState<ReturnType<typeof practiceFeedback>>();
  const [hits, setHits] = useState(0);
  const [tries, setTries] = useState(0);
  const [attempt, setAttempt] = useState<{
    origin: number;
    wheel: ReturnType<typeof trainingWheel>;
  }>();
  const active = useRef(false);
  const wheel = attempt?.wheel ?? trainingWheel(settings, 0);
  useLayoutEffect(() => {
    const el = modal.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  function next() {
    setLast(undefined);
    setStep((s) => s + 1);
    setMessage("");
  }
  function start() {
    if (active.current) return;
    setLast(undefined);
    setMessage("");
    active.current = true;
    setAttempt({
      origin: performance.now(),
      wheel: trainingWheel(settings, Math.floor(Math.random() * 1000)),
    });
  }
  function cancel() {
    active.current = false;
    setAttempt(undefined);
  }
  function stop(frameMs?: number) {
    if (!active.current || !attempt) return;
    cancel();
    const feedback = practiceFeedback(attempt.wheel, frameMs);
    const text = feedback.message;
    if (guided) next();
    setLast(feedback);
    setMessage(text);
    setTries((n) => n + 1);
    if (
      text === "¡Impacto!" ||
      text === "¡Esquive!" ||
      text === "¡Contraataque!"
    )
      setHits((n) => n + 1);
  }
  useEffect(() => {
    if (!attempt) return;
    const timer = window.setTimeout(
      () => stop(),
      Math.max(0, attempt.origin + attempt.wheel.endsAt - performance.now()),
    );
    return () => window.clearTimeout(timer);
  }, [attempt]);
  const [title, description] = steps[step];
  return (
    <dialog
      className="training"
      data-guide={guided}
      aria-labelledby="training-title"
      ref={modal}
      onCancel={(e) => {
        e.preventDefault();
        if (attempt) cancel();
        else onClose();
      }}
    >
      <div className="training-head">
        <span>
          {guided
            ? "Cómo jugar · " + (step + 1) + " / " + steps.length
            : "Atributos de ejemplo"}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Cerrar entrenamiento"
          onClick={onClose}
        >
          <X size={21} />
        </button>
      </div>
      {guided && (
        <div className="host-letter">
          <span aria-hidden="true">U</span>Invitación del Anfitrión
        </div>
      )}
      <h2 id="training-title">{guided ? title : "Entrenar ruletas"}</h2>
      <Range
        distance={guided ? distance : settings.distance}
        select={guided && step === 2 ? next : undefined}
      />
      {guided ? (
        <p aria-live="polite">{description}</p>
      ) : (
        <>
          <Options
            value={options}
            update={(v) => {
              setLast(undefined);
              setOptions(v);
              setMessage("");
            }}
          />
          <p>
            {wheel.kind === "dodge" ? (
              <>
                Verde para esquivar.{" "}
                <span className="wheel-counter-tip">
                  ◆ Azul para esquivar y contraatacar.
                </span>
              </>
            ) : (
              "Frená en el verde con un toque, Espacio o Enter."
            )}
          </p>
        </>
      )}
      {(!guided || step === 3 || step === 4) && (
        <div className="training-metrics">
          <span>
            {wheel.chance}% {wheel.kind === "attack" ? "verde" : "esquive"}
          </span>
          {wheel.counterChance && (
            <span className="wheel-counter-tip">
              ◆ {wheel.counterChance}% azul
            </span>
          )}
          <span>
            {(wheel.periodMs / 1000).toLocaleString("es-AR")} s/vuelta
          </span>
          <span>5,5 s de plazo</span>
        </div>
      )}
      <div className="training-score" role="status">
        {last?.turn !== undefined && (
          <span
            className="practice-mark"
            aria-hidden="true"
            style={
              {
                ...wheelSectors(last.chance, last.counterChance),
                "--stop": last.turn + "turn",
              } as CSSProperties
            }
          />
        )}
        {attempt
          ? "Preparate…"
          : last?.timing
            ? last.timing + " · " + message
            : message}{" "}
        {!guided && (
          <span>
            Aciertos · {hits} de {tries}
          </span>
        )}
      </div>
      <div className="training-controls">
        {guided && step === 0 && (
          <button type="button" className="button gold" onClick={next}>
            Tirar movimiento D6
          </button>
        )}
        {guided && step === 1 && (
          <button
            type="button"
            className="button gold"
            onClick={() => {
              setDistance(distance - 1);
              if (distance === 4) next();
            }}
          >
            Avanzar una casilla →
          </button>
        )}
        {(!guided || step === 3 || step === 4) && (
          <button
            type="button"
            className="button gold"
            disabled={!!attempt}
            onClick={start}
          >
            {guided
              ? step === 3
                ? "Tirar D20 + D6"
                : "Practicar esquive"
              : tries
                ? "Volver a intentar"
                : "Empezar práctica"}
          </button>
        )}
        {guided &&
          step === 5 &&
          ["Curación", "Furia", "Pureza"].map((p, i) => (
            <button
              type="button"
              className="button"
              key={p}
              onClick={() => {
                setLast(undefined);
                i === 2
                  ? next()
                  : setMessage(
                      p + " recupera vida, pero el veneno sigue. Probá otra.",
                    );
              }}
            >
              {p}
            </button>
          ))}
        {guided && step === 6 && (
          <>
            <button type="button" className="button" onClick={onClose}>
              Volver al inicio
            </button>
            <button type="button" className="button gold" onClick={onTrain}>
              Entrenar ruletas
            </button>
          </>
        )}
      </div>
      {attempt && (
        <CombatWheel
          game={example}
          wheel={attempt.wheel}
          wheelOrigin={attempt.origin}
          onCancel={cancel}
          onStop={stop}
        />
      )}
    </dialog>
  );
}
