import { useRef, useState } from "react";
import {
  ArrowLeft,
  ChartColumn,
  Copy,
  Download,
  Flag,
  Play,
  RotateCcw,
  Swords,
  X,
} from "lucide-react";
import { classes, type ClassId } from "@umbral/content";
import type {
  LabTeam,
  LabConfig,
  SimulationInput,
  SimulationView,
} from "@umbral/protocol";
import { cellName } from "./battle-map";
import { useSimulation } from "./use-simulation";
import "./auto-lab.css";

type Result = SimulationView["teams"][number];
const ids = Object.keys(classes) as ClassId[];
const letters = ["A", "B"];
const modes = { random: "Al azar", hit: "Acierto y golpe recibido" };
const stats = [
  ["damage", "Daño %", -50, 100],
  ["armor", "Armadura", -10, 10],
  ["resistance", "Resistencia", -10, 10],
  ["accuracy", "Puntería", -10, 10],
] as const;
const format = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });
const pct = (value: number, count: number) =>
  format.format((value * 100) / count) + "%";
const signed = (n: number) => (n > 0 ? "+" : "") + format.format(n);
const original = (config: LabConfig): LabTeam =>
  config.heroes.map(({ classId }) => ({
    classId,
    damage: 0,
    armor: 0,
    resistance: 0,
    accuracy: 0,
  }));

// Las condiciones y los ajustes pertenecen a la casilla, incluso al intercambiar dos clases.
function changeClass(team: LabTeam, index: number, id: ClassId): LabTeam {
  return team.map((hero, i) => ({
    ...hero,
    classId:
      i === index
        ? id
        : hero.classId === id
          ? team[index].classId
          : hero.classId,
  }));
}

function TeamEditor({
  name,
  team,
  config,
  update,
  copy,
}: {
  name: string;
  team: LabTeam;
  config: LabConfig;
  update: (v: LabTeam) => void;
  copy?: () => void;
}) {
  return (
    <section className="lab-panel auto-editor" aria-label={"Equipo " + name}>
      <div className="lab-line">
        <h3>
          <b className="auto-banner">{name}</b>Equipo {name}
        </h3>
        {copy && (
          <button type="button" className="lab-btn" onClick={copy}>
            <Copy size={16} />
            Copiar A
          </button>
        )}
        <button
          type="button"
          className="lab-btn"
          onClick={() => update(original(config))}
        >
          <RotateCcw size={16} />
          Restablecer
        </button>
      </div>
      {team.map((hero, i) => {
        const initial = config.heroes[i],
          slot = name + (i + 1);
        return (
          <div className="auto-slot" key={slot}>
            <div className="auto-class">
              <img alt="" src={classes[hero.classId].portrait} />
              <div>
                <select
                  aria-label={"Clase " + slot}
                  value={hero.classId}
                  onChange={(e) =>
                    update(changeClass(team, i, e.target.value as ClassId))
                  }
                >
                  {ids.map((id) => (
                    <option key={id} value={id}>
                      {classes[id].name}
                    </option>
                  ))}
                </select>
                <small title="Casilla · Vida inicial · Recurso">
                  {cellName(initial)} · {initial.hpPercent}% · ◆{" "}
                  {initial.resource}
                </small>
              </div>
            </div>
            <div className="auto-stats">
              {stats.map(([key, text, min, max]) => (
                <label key={key}>
                  {text}
                  <input
                    type="number"
                    required
                    min={min}
                    max={max}
                    step={1}
                    aria-label={text + " " + slot}
                    value={Number.isNaN(hero[key]) ? "" : hero[key]}
                    onChange={(e) =>
                      update(
                        team.map((h, j) =>
                          i === j ? { ...h, [key]: e.target.valueAsNumber } : h,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function summary(team: Result, count: number) {
  const size = team.heroes.length;
  const mean = team.heroes.reduce((s, h) => s + h.dealt, 0) / size;
  const survival = team.heroes.reduce((s, h) => s + h.survived, 0) / size;
  return team.heroes.flatMap((h) => {
    const outliers = [];
    if (h.dealt > mean * 1.5) outliers.push("daño alto");
    if ((h.survived - survival) / count > 0.2)
      outliers.push("supervivencia alta");
    return outliers.length
      ? [classes[h.classId].name + " · " + outliers.join(" y ")]
      : [];
  });
}

function BalanceNotes({ view }: { view: SimulationView }) {
  const { teams, completed } = view;
  const diff =
    teams.length === 2
      ? (100 * (teams[1].wins - teams[0].wins)) / completed
      : undefined;
  const stable = completed >= 100 && view.status === "done";
  const findings = stable
    ? teams.flatMap((team, i) =>
        summary(team, completed).map((s) => letters[i] + " · " + s),
      )
    : [];
  return (
    <aside className="auto-note">
      {diff !== undefined && (
        <b>Victorias de B frente a A · {signed(diff)} puntos porcentuales</b>
      )}
      {!stable ? (
        <p>
          Los avisos de balance se habilitan al terminar al menos 100 combates
          por equipo.
        </p>
      ) : (
        <>
          {diff !== undefined && Math.abs(diff) > 10 && (
            <p>
              <Flag size={15} />
              La diferencia de victorias supera los 10 puntos. Probá cambiar una
              sola variable para aislar su efecto.
            </p>
          )}
          {findings.length > 0 && (
            <ul>
              {findings.map((f) => (
                <li key={f}>
                  <Flag size={15} />
                  {f}
                </li>
              ))}
            </ul>
          )}
          <p>
            En grupos de dos o más se destaca a quien supere 1,5 veces el daño
            medio del equipo o su supervivencia media en más de 20 puntos
            porcentuales. Las señales dependen del rol y de esta sala.
          </p>
        </>
      )}
    </aside>
  );
}

function Metric({
  text,
  value,
  max,
  caption,
}: {
  text: string;
  value: number;
  max: number;
  caption: string;
}) {
  return (
    <div className="auto-metric">
      <span>
        {text} <b>{caption}</b>
      </span>
      <div aria-hidden>
        <i style={{ width: (value / max) * 100 + "%" }} />
      </div>
    </div>
  );
}

function TeamReport({
  name,
  team,
  setup,
  count,
  peak,
}: {
  name: string;
  team: Result;
  setup: LabTeam;
  count: number;
  peak: number;
}) {
  return (
    <section className="lab-panel auto-outcome">
      <div className="lab-line">
        <h3>
          <b className="auto-banner">{name}</b>Equipo {name}
        </h3>
        <small>{format.format(team.rounds / count)} rondas de media</small>
      </div>
      <p>
        <strong>{pct(team.wins, count)}</strong> de victorias
      </p>
      <div className="auto-stacked" aria-hidden>
        {[team.wins, team.losses, team.limits].map((n, i) => (
          <i key={i} style={{ width: (n / count) * 100 + "%" }} />
        ))}
      </div>
      <div className="auto-key">
        <span>{team.wins} victorias</span>
        <span>{team.losses} derrotas</span>
        <span>{team.limits} al límite</span>
      </div>
      {team.heroes.map((hero, i) => {
        const mods = stats
          .filter(([key]) => setup[i][key] !== 0)
          .map(([key, text]) => text + " " + signed(setup[i][key]));
        return (
          <div className="auto-hero-result" key={hero.classId}>
            <div className="auto-person">
              <img alt="" src={classes[hero.classId].portrait} />
              <div>
                <b>{classes[hero.classId].name}</b>
                <small>{mods.join(" · ") || "Valores base"}</small>
              </div>
            </div>
            <div className="auto-bars">
              <Metric
                text="Infligido"
                value={hero.dealt}
                max={peak}
                caption={format.format(hero.dealt / count) + " PV"}
              />
              <Metric
                text="Recibido"
                value={hero.taken}
                max={peak}
                caption={format.format(hero.taken / count) + " PV"}
              />
              <Metric
                text="En pie al final"
                value={hero.survived}
                max={count}
                caption={pct(hero.survived, count)}
              />
            </div>
          </div>
        );
      })}
    </section>
  );
}

function download(input: SimulationInput, view: SimulationView) {
  const { config } = input,
    n = view.completed;
  const rows = view.teams.flatMap((t, i) =>
    t.heroes.map((h, j) => {
      const position = config.heroes[j],
        hero = input.teams[i][j];
      return [
        letters[i],
        config.seed,
        config.stage,
        config.room,
        config.challenge,
        config.traps ? "Sí" : "No",
        config.enemies.length,
        modes[input.mode],
        n,
        view.count,
        view.status,
        t.wins,
        t.losses,
        t.limits,
        (100 * t.wins) / n,
        t.rounds / n,
        classes[h.classId].name,
        cellName(position),
        position.hpPercent,
        position.resource,
        hero.damage,
        hero.armor,
        hero.resistance,
        hero.accuracy,
        h.dealt / n,
        h.taken / n,
        (100 * h.survived) / n,
      ];
    }),
  );
  const fields = [
    "Equipo",
    "Semilla",
    "Mapa",
    "Fase",
    "Dificultad",
    "Trampas",
    "Enemigos",
    "Ruletas",
    "Completados",
    "Programados",
    "Estado",
    "Victorias",
    "Derrotas",
    "Sin resolver",
    "Victorias %",
    "Rondas medias",
    "Clase",
    "Casilla",
    "PV inicial %",
    "Recurso inicial",
    "Ajuste daño %",
    "Ajuste armadura",
    "Ajuste resistencia",
    "Ajuste puntería",
    "PV infligidos medios",
    "PV recibidos medios",
    "Supervivencia %",
  ];
  const csv =
    "\ufeff" +
    [fields, ...rows]
      .map((row) =>
        row
          .map((v) =>
            typeof v === "number"
              ? String(+v.toFixed(3)).replace(".", ",")
              : '"' + v.replaceAll('"', '""') + '"',
          )
          .join(";"),
      )
      .join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "umbral-simulacion-" + config.seed + ".csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function SimulationReport({
  input,
  view,
  changed,
}: {
  input: SimulationInput;
  view: SimulationView;
  changed: boolean;
}) {
  const peak = Math.max(
    1,
    ...view.teams.flatMap((team) =>
      team.heroes.flatMap((h) => [h.dealt, h.taken]),
    ),
  );
  return (
    <section className="auto-report" aria-label="Resultados de la simulación">
      <div className="lab-line">
        <h2>
          <ChartColumn size={20} />
          Informe {view.status !== "done" ? "parcial" : "de combate"}
        </h2>
        <button
          type="button"
          className="lab-btn"
          onClick={() => download(input, view)}
        >
          <Download size={16} />
          Descargar CSV
        </button>
      </div>
      {changed && (
        <p className="auto-warn">
          Cambiaste los ajustes. El informe conserva los resultados anteriores
          hasta la próxima simulación.
        </p>
      )}
      <p>
        {modes[input.mode]} · Semilla {input.config.seed} · Promedios por
        combate. El límite es de 25 rondas. Los encuentros sin resolver cuentan
        en los porcentajes.
      </p>
      <div className="auto-teams">
        {view.teams.map((team, i) => (
          <TeamReport
            key={i}
            name={letters[i]}
            team={team}
            setup={input.teams[i]}
            count={view.completed}
            peak={peak}
          />
        ))}
      </div>
      <BalanceNotes view={view} />
    </section>
  );
}

const status = {
  running: "Simulando",
  done: "Simulación terminada",
  cancelled: "Simulación cancelada",
  failed: "Simulación interrumpida",
};
export function AutoLab({
  config,
  close,
}: {
  config: LabConfig;
  close: () => void;
}) {
  const { view, busy, error, start, cancel } = useSimulation();
  const [input, setInput] = useState<SimulationInput>(() => ({
    config,
    count: 100,
    mode: "random",
    teams: [original(config)],
  }));
  const [last, setLast] = useState<SimulationInput>();
  const progress = useRef<HTMLDivElement>(null);
  const compare = input.teams.length === 2;
  const edit = (i: number, team: LabTeam) =>
    setInput({
      ...input,
      teams: input.teams.map((t, j) => (j === i ? team : t)),
    });
  return (
    <div className="auto-lab">
      <div className="lab-line">
        <h2>
          <Swords size={20} />
          Simulación automática
        </h2>
        <button
          type="button"
          className="lab-btn"
          disabled={busy}
          onClick={close}
        >
          <ArrowLeft size={16} />
          Volver al escenario
        </button>
      </div>
      <p>
        Nivel {config.stage} · Fase {config.room} · {config.challenge} ·{" "}
        {config.enemies.length === 1
          ? "1 enemigo"
          : config.enemies.length + " enemigos"}{" "}
        · {config.traps ? "Con trampas" : "Sin trampas"} · Semilla {config.seed}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          setLast(input);
          void start(input);
          requestAnimationFrame(() =>
            progress.current?.scrollIntoView({ block: "nearest" }),
          );
        }}
      >
        <fieldset disabled={busy}>
          <div className="lab-panel auto-options">
            <label>
              Combates por equipo
              <select
                value={input.count}
                onChange={(e) =>
                  setInput({
                    ...input,
                    count: Number(e.target.value) as SimulationInput["count"],
                  })
                }
              >
                {[10, 100, 1000].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ruletas
              <select
                value={input.mode}
                onChange={(e) =>
                  setInput({
                    ...input,
                    mode: e.target.value as SimulationInput["mode"],
                  })
                }
              >
                <option value="random">{modes.random}</option>
                <option value="hit">{modes.hit}</option>
              </select>
            </label>
            <p>
              La IA controla todos los turnos.{" "}
              {input.mode === "random"
                ? "La ruleta se frena al azar. Su resultado no estima la destreza humana."
                : "Los héroes aciertan y reciben los ataques sin esquivar."}{" "}
              Los dados siempre se tiran al azar.
            </p>
            <button
              type="button"
              className="lab-btn"
              onClick={() =>
                setInput({
                  ...input,
                  teams: compare
                    ? [input.teams[0]]
                    : [input.teams[0], input.teams[0]],
                })
              }
            >
              {compare ? (
                <>
                  <X size={16} />
                  Quitar B
                </>
              ) : (
                <>
                  <Copy size={16} />
                  Comparar con B
                </>
              )}
            </button>
          </div>
          <p>
            Si elegís una clase ya presente, los héroes intercambian lugares.
            Cada casilla conserva vida, recurso y ajustes.{" "}
            {compare &&
              "Ambos equipos se enfrentan a los mismos rivales con las mismas semillas."}
          </p>
          <div className="auto-teams">
            {input.teams.map((team, i) => (
              <TeamEditor
                key={i}
                config={config}
                name={letters[i]}
                team={team}
                update={(next) => edit(i, next)}
                copy={i === 1 ? () => edit(1, input.teams[0]) : undefined}
              />
            ))}
          </div>
          <p>
            Ajustes temporales · Daño de −50% a +100%. Armadura, resistencia y
            puntería de −10 a +10 puntos. Con cero se usa el valor original.
          </p>
        </fieldset>
        <div ref={progress} className="auto-run">
          {view ? (
            <div>
              <strong role="status">
                {status[view.status]} · {view.completed} / {view.count} por
                equipo
              </strong>
              <progress
                aria-label="Combates por equipo completados"
                value={view.completed}
                max={view.count}
              />
            </div>
          ) : (
            <b>
              {busy
                ? "Preparando la simulación…"
                : input.count * input.teams.length + " combates en total"}
            </b>
          )}
          {busy ? (
            <button
              key="cancel"
              type="button"
              className="lab-btn"
              onClick={(e) => {
                e.preventDefault();
                cancel();
              }}
            >
              <X size={16} />
              Cancelar
            </button>
          ) : (
            <button key="run" className="lab-btn primary" type="submit">
              <Play size={16} />
              Iniciar simulación
            </button>
          )}
        </div>
      </form>
      {error && (
        <div className="lab-error" role="alert">
          {error}
        </div>
      )}
      {view && view.completed > 0 && last && (
        <SimulationReport input={last} view={view} changed={input !== last} />
      )}
    </div>
  );
}
