import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LockKeyhole, Medal, X } from "lucide-react";
import { MenuIcon } from "./menu-icon";
import { classes } from "@umbral/content";
import { classSchema, type GameView, type PlayerView } from "@umbral/protocol";
import { challengeName } from "./challenge";
import { medals } from "./expedition-results";
import {
  clearJourney,
  readJourney,
  recordJourney,
  type Journey,
} from "./journey-record";
import "./journey-book.css";

type Hero = PlayerView["classId"];
const date = new Intl.DateTimeFormat("es-AR", { dateStyle: "short" });
const issue = {
  blocked:
    "No se pudo acceder al diario. Revisá el espacio y los permisos de este navegador.",
  invalid:
    "El diario tiene datos que no podemos leer. Podés borrarlo para volver a empezar.",
};

function locationLabel(e: Journey["recent"][number]) {
  if (e.mode === "abyss")
    return (
      "Abismo · " +
      e.depth +
      (e.depth === 1 ? " oleada superada" : " oleadas superadas")
    );
  return (
    (e.mode === "duel" ? "Última apuesta" : "Sala " + e.depth + " de 9") +
    (e.won ? " · Victoria" : " · Derrota")
  );
}

export function JourneyPages({
  book,
  initial,
}: {
  book: Journey;
  initial?: Hero;
}) {
  const [hero, select] = useState(initial ?? book.recent[0]?.hero ?? "paladin");
  const marks = book.marks.find((m) => m.hero === hero);
  const earned = medals.filter(
    (m) => (marks?.best[m.key] ?? 0) >= m.goal,
  ).length;
  return (
    <>
      {!book.recent.length && (
        <p>
          Tu primera página se escribe al terminar una expedición o un intento
          del Abismo desde este control.
        </p>
      )}
      <label>
        Clase
        <select
          value={hero}
          onChange={(e) => select(classSchema.parse(e.target.value))}
        >
          {classSchema.options.map((id) => (
            <option key={id} value={id}>
              {classes[id].name}
            </option>
          ))}
        </select>
      </label>
      <div className="journey-highlights" aria-live="polite">
        <h3>
          {classes[hero].name} · {earned} de {medals.length} medallas
        </h3>
        <p>
          {marks?.campaign ? "Campaña ganada" : "Campaña pendiente"} ·{" "}
          {marks?.duel ? "Anfitrión vencido" : "Duelo pendiente"}
        </p>
        <p>
          Mejor intento del Abismo ·{" "}
          {marks?.waves === 1
            ? "1 oleada superada"
            : (marks?.waves ?? 0) + " oleadas superadas"}
        </p>
      </div>
      <ul className="journey-medals">
        {medals.map(({ key, title, label, goal }) => {
          const high = marks?.best[key] ?? 0;
          const unlocked = high >= goal;
          const Icon = unlocked ? Medal : LockKeyhole;
          return (
            <li key={key} data-earned={unlocked}>
              <Icon
                aria-label={unlocked ? "Conseguida" : "Pendiente"}
                role="img"
                size={24}
              />
              <span>
                <b>{title}</b>
                {label} · {high} / {goal}
              </span>
            </li>
          );
        })}
      </ul>
      <p>
        Cada marca compara tu mejor resultado en una partida con la meta de la
        medalla.
      </p>
      {!!book.recent.length && (
        <section>
          <h3>Últimos desenlaces · Todas las clases</h3>
          <ol>
            {book.recent.map((e) => (
              <li key={e.stamp}>
                <strong>
                  {classes[e.hero].name} · {locationLabel(e)}
                </strong>
                <span>
                  {date.format(e.date)} · {challengeName(e.challenge)} ·{" "}
                  {e.medals} {e.medals === 1 ? "medalla" : "medallas"}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}

function JourneyDialog({
  initial,
  close,
}: {
  initial?: Hero;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [book, setBook] = useState(() => readJourney());
  const [confirm, ask] = useState(false);
  const [notice, say] = useState("");
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  function erase() {
    if (clearJourney()) {
      setBook({ marks: [], recent: [] });
      say("Diario borrado en este navegador.");
    } else say("No se pudo borrar el diario.");
    ask(false);
  }
  return (
    <dialog
      className="journey-book"
      ref={ref}
      aria-labelledby="journey-title"
      onClose={close}
    >
      <header>
        <h2 id="journey-title">Diario del viajero</h2>
        <button
          type="button"
          aria-label="Cerrar diario"
          onClick={() => ref.current?.close()}
        >
          <X size={22} aria-hidden />
        </button>
      </header>
      <p>
        Solo en este navegador. Si compartís el dispositivo, sus usuarios
        también pueden leer el diario.
      </p>
      {typeof book === "string" ? (
        <p role="alert">{issue[book]}</p>
      ) : (
        <JourneyPages book={book} initial={initial} />
      )}
      <p role="status">{notice}</p>
      {(book === "invalid" ||
        (typeof book !== "string" && book.marks.length > 0)) &&
        (confirm ? (
          <div
            className="journey-erase"
            role="group"
            aria-label="Borrar diario"
          >
            <p>
              ¿Borrar las marcas, medallas y el historial de todas las clases en
              este navegador? No se puede deshacer.
            </p>
            <button type="button" autoFocus onClick={() => ask(false)}>
              Cancelar
            </button>
            <button type="button" onClick={erase}>
              Confirmar borrado
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => ask(true)}>
            Borrar diario
          </button>
        ))}
    </dialog>
  );
}

export function JourneyButton({
  className,
  initial,
}: {
  className?: string;
  initial?: Hero;
}) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-haspopup="dialog"
        onClick={() => toggle(true)}
      >
        <MenuIcon name="journal" /> Diario del viajero
      </button>
      {open &&
        createPortal(
          <JourneyDialog initial={initial} close={() => toggle(false)} />,
          document.body,
        )}
    </>
  );
}

export function JourneyResult({
  game,
  playerId,
}: {
  game: GameView;
  playerId: string;
}) {
  const [status, setStatus] = useState<ReturnType<typeof recordJourney>>();
  const saved = useRef<string>(null);
  useEffect(() => {
    const key = playerId + "-" + game.revision;
    if (saved.current === key) return;
    const result = recordJourney(game, playerId);
    if (result === "saved") saved.current = key;
    setStatus(result);
  }, [game, playerId]);
  const hero = game.players.find((p) => p.id === playerId)?.classId;
  if (!hero) return null;
  return (
    <div className="journey-control">
      <JourneyButton className="button" initial={hero} />
      {status && status !== "saved" && <p role="alert">{issue[status]}</p>}
    </div>
  );
}
