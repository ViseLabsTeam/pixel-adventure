import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Leaf,
  Music,
  Skull,
  Users,
  Shield,
  Swords,
  Sparkles,
  Crosshair,
  Smartphone,
  Monitor,
  ChevronLeft,
} from "lucide-react";
import { classes, type ClassId } from "@umbral/content";
import {
  maxPlayers,
  type Challenge,
  type ClassAvailability,
  type Session,
} from "@umbral/protocol";
import { api, loadSession } from "../connection/use-campaign";
import { HomeMusic } from "../ui/HomeMusic";
import type { Preferences } from "../ui/shared";
import { ChallengePicker } from "./challenge";
import { JourneyPicker } from "./abyss";
import { PracticeButtons } from "./training";
import { JourneyButton } from "./journey-book";
import { MenuIcon } from "./menu-icon";
import "./class-selection.css";
const titleMark = new URL("./umbral.svg", import.meta.url).href;

const classIcons = {
  paladin: Shield,
  warrior: Swords,
  mage: Sparkles,
  archer: Crosshair,
  druid: Leaf,
  bard: Music,
  necromancer: Skull,
};
function newReservationToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
export function Home({
  onSession,
  preferences,
  onMusicChange,
}: {
  onSession: (session: Session, recoveryCode?: string) => void;
  preferences: Preferences;
  onMusicChange: (enabled: boolean) => void;
}) {
  const [training, setTraining] = useState(false);
  const [masterActive, setMasterActive] = useState(false);
  const [challenge, setChallenge] = useState<Challenge>("normal");
  const [abyss, setAbyss] = useState(false);
  const masterInteraction = {
    onMouseEnter: () => setMasterActive(true),
    onMouseLeave: () => setMasterActive(false),
    onFocus: () => setMasterActive(true),
    onBlur: () => setMasterActive(false),
  };
  const hash = location.hash.split("/");
  const sanctuary = hash[1] === "santuario";
  const invited = hash[1] === "join" && hash[2]?.length === 6;
  const [page, setPage] = useState<"home" | "join" | "recover">(
    hash[1] === "join" ? "join" : "home",
  );
  const [name, setName] = useState(""),
    [code, setCode] = useState(hash[2] ?? ""),
    [classId, setClassId] = useState<ClassId | null>(null),
    [availability, setAvailability] = useState<ClassAvailability | null>(null),
    [selectionBusy, setSelectionBusy] = useState(false),
    [recovery, setRecovery] = useState(""),
    [claimCode, setClaimCode] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  const roster = useRef<HTMLElement>(null);
  const reservationToken = useRef<string>("");
  if (!reservationToken.current)
    reservationToken.current = newReservationToken();
  const currentCode = useRef(code);
  currentCode.current = code;
  useEffect(() => {
    if (page !== "join" || code.length !== 6) {
      setAvailability(null);
      return;
    }
    let cancelled = false;
    const refresh = async () => {
      try {
        const next = await api("class-availability", {
          code,
          reservationToken: reservationToken.current,
        });
        if (!cancelled) {
          setAvailability(next);
          if (
            classId &&
            (next.occupied.includes(classId) || next.reserved.includes(classId))
          )
            setClassId(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setAvailability(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "No se pudo consultar la mesa.",
          );
        }
      }
    };
    void refresh();
    // Seis celulares pueden compartir el límite de 120 peticiones por IP y minuto.
    const timer = setInterval(() => void refresh(), 6000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [page, code, classId]);
  useEffect(() => {
    if (page !== "join" || !classId || code.length !== 6) return;
    const timer = setInterval(() => {
      void api("reserve-class", {
        code,
        classId,
        reservationToken: reservationToken.current,
      }).catch((cause) => {
        setClassId(null);
        setError(
          cause instanceof Error ? cause.message : "Se perdió la reserva.",
        );
      });
    }, 10000);
    return () => clearInterval(timer);
  }, [page, code, classId]);
  async function selectClass(id: ClassId) {
    if (code.length !== 6 || selectionBusy) return;
    setSelectionBusy(true);
    setError("");
    try {
      await api("reserve-class", {
        code,
        classId: id,
        reservationToken: reservationToken.current,
      });
      if (currentCode.current === code) {
        // El cambio de clase ya dispara la consulta inmediata de disponibilidad.
        setClassId(id);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "No se pudo elegir el personaje.",
      );
      setAvailability(
        await api("class-availability", {
          code,
          reservationToken: reservationToken.current,
        }).catch(() => null),
      );
    } finally {
      setSelectionBusy(false);
    }
  }
  function releaseSelection(previousCode = code) {
    if (classId && previousCode.length === 6) {
      const oldToken = reservationToken.current;
      reservationToken.current = newReservationToken();
      void api("release-class", {
        code: previousCode,
        reservationToken: oldToken,
      }).catch(() => undefined);
    }
    setClassId(null);
  }
  async function run(
    operation: () => Promise<{ session: Session; recoveryCode?: string }>,
  ) {
    setBusy(true);
    setError("");
    try {
      const result = await operation();
      onSession(result.session, result.recoveryCode);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "No se pudo abrir la mesa.",
      );
    } finally {
      setBusy(false);
    }
  }
  const last = loadSession();
  const rules = {
    dungeon: true,
    tactical: true,
    challenge,
    ...(abyss ? { abyss: true } : sanctuary ? { stage: 2 } : {}),
  };
  return (
    <main className="home" data-page={page} data-abyss={abyss}>
      <section className="title-screen" hidden={page !== "home"}>
        <div className="title-scene">
          {page === "home" && !training && (
            <HomeMusic
              enabled={preferences.homeMusic}
              volume={preferences.volume}
              onChange={onMusicChange}
            />
          )}
          <div className="title-menu">
            <h1 ref={title} tabIndex={-1}>
              <img src={titleMark} alt="Umbral" />
            </h1>
            <p className="title-motto">La mesa de los destinos</p>
            <div className="adventure-panel">
              {sanctuary && !abyss && (
                <div className="sanctuary-start">
                  <h2>Santuario de la Luna Sumergida</h2>
                  Nivel 2 · Tu grupo empieza con el equipo inicial.
                </div>
              )}
              <JourneyPicker
                abyss={abyss}
                onChange={(next) => {
                  if (next && challenge === "historia") setChallenge("normal");
                  setAbyss(next);
                }}
                disabled={busy}
              />
              <ChallengePicker
                abyss={abyss}
                value={challenge}
                onChange={setChallenge}
                disabled={busy}
              />
              <div className="hero-actions">
                <button
                  className="button gold"
                  {...masterInteraction}
                  disabled={busy}
                  onClick={() => void run(() => api("campaigns", rules))}
                >
                  <MenuIcon name="swords" />
                  {busy ? "Preparando la mesa…" : "Crear una partida"}
                </button>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    void run(() =>
                      api("campaigns", {
                        mode: "ONLINE",
                        ...rules,
                      }),
                    )
                  }
                >
                  <MenuIcon name="world" />
                  Crear partida online
                </button>
                <button
                  className="button"
                  {...masterInteraction}
                  onClick={() => {
                    setPage("join");
                    setError("");
                  }}
                >
                  <MenuIcon name="team" />
                  Unirse a una partida
                </button>
              </div>
              <button
                type="button"
                className="resume-game"
                onClick={() => {
                  setPage("recover");
                  setError("");
                }}
              >
                <MenuIcon name="scroll" /> Continuar una aventura guardada
              </button>
              {page === "home" && error && (
                <p role="alert" className="error-banner">
                  {error}
                </p>
              )}
            </div>
            <div className="hero-meta">
              <span>
                <Users size={16} />
                2–{maxPlayers} viajeros
              </span>
              <span>
                <Monitor size={16} />
                Una pantalla compartida
              </span>
              <span>
                <Smartphone size={16} />
                Tu celular es el control
              </span>
            </div>
          </div>
        </div>
        <nav className="title-links" aria-label="Guía y exploración">
          <PracticeButtons onOpenChange={setTraining} />
          {!abyss && (
            <a href={sanctuary ? "/" : "/mapas/santuario"}>
              <MenuIcon name="map" />
              {sanctuary ? "Volver al primer nivel" : "Explorar el nivel 2"}
            </a>
          )}
          <button
            type="button"
            onClick={() => {
              roster.current?.focus({ preventScroll: true });
              roster.current?.scrollIntoView();
            }}
          >
            <MenuIcon name="shield" /> Conocé a los héroes
          </button>
          <JourneyButton className="journey-link" />
        </nav>
      </section>
      {page !== "home" && error && (
        <p role="alert" className="error-banner">
          {error}
        </p>
      )}
      {page !== "home" && (
        <section className="entry-panel" id="entry">
          <button
            className="text-link"
            onClick={() => {
              releaseSelection();
              setPage("home");
            }}
          >
            <ChevronLeft size={15} /> Volver
          </button>
          <span className="eyebrow">
            {page === "join" ? "TU LUGAR EN LA MESA" : "VOLVÉ AL CAMINO"}
          </span>
          <h2>
            {page === "join"
              ? "Elegí quién vas a ser."
              : "Continuar la aventura."}
          </h2>
          {page === "join" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (classId)
                  void run(() =>
                    api("join", {
                      code,
                      name,
                      classId,
                      reservationToken: reservationToken.current,
                    }),
                  );
              }}
            >
              <div className="form-grid" data-invited={invited}>
                <label>
                  Código de la mesa
                  <input
                    autoFocus={!invited}
                    placeholder="ABC234"
                    value={code}
                    onChange={(e) => {
                      releaseSelection(code);
                      setCode(e.target.value.toUpperCase());
                      setAvailability(null);
                      setError("");
                    }}
                    maxLength={6}
                    required
                    autoComplete="off"
                  />
                </label>
                <label>
                  Nombre del viajero
                  <input
                    autoFocus={invited}
                    placeholder="¿Cómo te llaman?"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    minLength={2}
                    maxLength={20}
                    required
                  />
                </label>
              </div>
              {availability?.status === "LOBBY" &&
                availability.playerCount !== undefined && (
                  <p role="status" className="class-availability">
                    {availability.playerCount}/{maxPlayers} viajeros ·{" "}
                    {availability.playerCount >= maxPlayers
                      ? "Mesa completa."
                      : "Cada viajero elige una clase distinta."}
                  </p>
                )}
              <div
                className="class-selection"
                role="radiogroup"
                aria-label="Personaje"
              >
                {(Object.keys(classes) as ClassId[]).map((id) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={classId === id}
                    className={`class-option ${classId === id ? "selected" : ""}`}
                    disabled={
                      selectionBusy ||
                      code.length !== 6 ||
                      !availability ||
                      availability.status !== "LOBBY" ||
                      (availability.playerCount ?? 0) >= maxPlayers ||
                      availability.occupied.includes(id) ||
                      availability.reserved.includes(id)
                    }
                    onClick={() => void selectClass(id)}
                    key={id}
                  >
                    <img src={classes[id].portrait} alt="" />
                    <span>
                      {classes[id].name}
                      <small>
                        {availability?.occupied.includes(id)
                          ? "Ocupado"
                          : availability?.reserved.includes(id)
                            ? "Reservado"
                            : `Alcance ${classes[id].range}`}
                      </small>
                    </span>
                    <i>{classId === id ? "✦" : "○"}</i>
                  </button>
                ))}
              </div>
              <button
                className="button gold"
                disabled={
                  busy ||
                  selectionBusy ||
                  !classId ||
                  (availability?.playerCount ?? 0) >= maxPlayers ||
                  availability?.status !== "LOBBY"
                }
              >
                Sentarme a la mesa <ArrowRight size={17} />
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => api("recover", { recoveryCode: recovery }));
              }}
            >
              <label>
                Código privado de recuperación
                <input
                  autoFocus
                  placeholder="Código del coordinador"
                  value={recovery}
                  onChange={(e) => setRecovery(e.target.value)}
                  required
                  autoComplete="off"
                />
              </label>
              <p className="muted">
                Es diferente al código público de la mesa. Recupera personajes,
                turno e inventario.
              </p>
              <button className="button gold" disabled={busy}>
                Recuperar mesa
              </button>
              {last && (
                <button
                  className="button"
                  type="button"
                  onClick={() => onSession(last)}
                >
                  Volver con este dispositivo
                </button>
              )}
            </form>
          )}
          {page === "recover" && (
            <form
              className="claim-form"
              onSubmit={(e) => {
                e.preventDefault();
                void run(() => api("claim", { claimCode }));
              }}
            >
              <h3>Recuperar mi personaje</h3>
              <label>
                Código de control
                <input
                  value={claimCode}
                  onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
                  minLength={16}
                  maxLength={16}
                  placeholder="Pedíselo al coordinador"
                  required
                  autoComplete="off"
                />
              </label>
              <button className="button" disabled={busy}>
                Recuperar personaje
              </button>
            </form>
          )}
        </section>
      )}
      <section
        ref={roster}
        tabIndex={-1}
        aria-label="Héroes"
        className="roster-preview"
        hidden={page !== "home"}
      >
        <div className="roster-intro">
          <img
            className="master-illustration"
            src={
              masterActive
                ? "/assets/maestro/maestro.PNG"
                : "/assets/maestro/maestro2.PNG"
            }
            loading="lazy"
            alt="El Anfitrión, maestro de ceremonias"
          />
          <div>
            <span className="eyebrow">EL ANFITRIÓN</span>
            <p>
              {abyss
                ? "«¿Buscan el fondo? Ni yo lo he visto.»"
                : "«Acérquense. Siempre hay un lugar más en mi mesa.»"}
            </p>
            <h2>¿Quién cruzará el umbral?</h2>
          </div>
        </div>
        <div className="preview-grid">
          {(Object.keys(classes) as ClassId[]).map((id) => {
            const Icon = classIcons[id];
            return (
              <article className={`preview-card ${id}`} key={id}>
                <div>
                  <Icon size={20} />
                  <h3>{classes[id].name}</h3>
                  <span>{classes[id].title}</span>
                  <p>{classes[id].description}</p>
                </div>
                <img src={classes[id].portrait} alt="" loading="lazy" />
              </article>
            );
          })}
        </div>
      </section>
      <footer hidden={page !== "home"}>
        DEMO JUGABLE · VALORES DE PRUEBA
        <button
          type="button"
          onClick={() => {
            title.current?.focus({ preventScroll: true });
            window.scrollTo(0, 0);
          }}
        >
          Volver al menú ↑
        </button>
      </footer>
    </main>
  );
}
