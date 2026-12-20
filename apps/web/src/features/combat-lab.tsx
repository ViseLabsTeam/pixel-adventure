import { useEffect, useState } from "react";
import {
  ArrowLeft,
  FlaskConical,
  RotateCcw,
  Undo2,
  Settings2,
  ChartColumn,
} from "lucide-react";
import {
  labConfigSchema,
  type LabInput,
  type LabCatalog,
  type LabConfig,
  type LabView,
  type LabRolls,
} from "@umbral/protocol";
import { api } from "../connection/use-campaign";
import { LabSetup } from "./lab-setup";
import { AutoLab } from "./auto-lab";
import { LabFight } from "./lab-fight";
import { LabResults, type LabEntry } from "./lab-results";
import "./combat-lab.css";

const initial: LabConfig = {
  stage: 1,
  room: 1,
  challenge: "normal",
  traps: false,
  seed: 4251,
  heroes: [
    { classId: "warrior", x: 3, y: 3, hpPercent: 100, resource: 300 },
    { classId: "archer", x: 2, y: 4, hpPercent: 100, resource: 300 },
  ],
  enemies: [
    { kind: "goblin", x: 4, y: 3, hpPercent: 100, light: false },
    { kind: "goblin-archer", x: 5, y: 4, hpPercent: 100, light: false },
  ],
};
const storageKey = "umbral.lab.setup.v1";
function restore(catalog: LabCatalog) {
  try {
    const saved = labConfigSchema.safeParse(
      JSON.parse(localStorage.getItem(storageKey) ?? "null"),
    );
    if (saved.success) {
      const x = saved.data;
      const map = catalog.maps.find(
        (m) => m.stage === x.stage && m.room === x.room,
      )!;
      const cells = [...x.heroes, ...x.enemies, ...map.walls];
      if (
        new Set(cells.map((c) => c.x + "," + c.y)).size === cells.length &&
        cells.every((c) => c.x < map.width && c.y < map.height) &&
        new Set(x.heroes.map((h) => h.classId)).size === x.heroes.length &&
        x.enemies.every((e) => catalog.enemies.some((f) => f.kind === e.kind))
      )
        return x;
    }
  } catch {
    /* La práctica funciona también sin almacenamiento local. */
  }
  return initial;
}
export function CombatLab() {
  const [catalog, setCatalog] = useState<LabCatalog>();
  const [config, update] = useState(initial);
  const [view, setView] = useState<LabView>();
  const [editing, edit] = useState(true);
  const [automatic, setAutomatic] = useState(false);
  const [rolls, setRolls] = useState<LabRolls>({
    attack: "hit",
    defense: "take",
    d20: 10,
    d6: 3,
  });
  const [history, setHistory] = useState<LabEntry[]>([]);
  const [baseline, setBaseline] = useState<LabEntry>();
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    document.title = "Laboratorio de combate · Umbral";
    api("lab/catalog")
      .then((c) => {
        setCatalog(c);
        update(restore(c));
      })
      .catch((e) => fail(e.message));
  }, []);
  async function send(input: LabInput) {
    if (busy) return;
    setBusy(true);
    fail("");
    try {
      const next = await api("lab", input, view?.token);
      if (input.type === "start") {
        try {
          localStorage.setItem(storageKey, JSON.stringify(input.config));
        } catch {
          /* Modo privado. */
        }
        setHistory([]);
        setBaseline(undefined);
        edit(false);
        window.scrollTo(0, 0);
      } else if (input.type === "back") {
        setBaseline(history.at(-1));
        setHistory((previous) => previous.slice(0, -1));
      } else if (view)
        setHistory((previous) => [
          ...previous,
          {
            round: view.round,
            damage: next.damage,
            events: next.events,
            ...(input.type === "attack" && { rolls: input.rolls }),
          },
        ]);
      setView(next);
      if (
        input.type === "attack" ||
        (next.damage.length > 0 && input.type === "position")
      )
        requestAnimationFrame(() =>
          document
            .getElementById("informe")
            ?.scrollIntoView({ block: "start" }),
        );
      else window.scrollTo(0, 0);
    } catch (e) {
      fail(e instanceof Error ? e.message : "No se pudo completar la prueba.");
    } finally {
      setBusy(false);
    }
  }
  const map = catalog?.maps.find(
    (m) => m.room === config.room && m.stage === config.stage,
  );
  const start = () => void send({ type: "start", config });
  return (
    <main className="combat-lab">
      <div className="lab-wrap">
        <header className="lab-head">
          <div>
            <a href="/">
              <ArrowLeft size={15} /> Umbral · Inicio
            </a>
            <h1>
              <FlaskConical aria-hidden /> Laboratorio de combate
            </h1>
            <p>
              {automatic
                ? "Balance automático · Compará equipos en el mismo escenario."
                : editing
                  ? "Jugá solo y controlá ambos pasos de la ronda. Las pruebas no afectan tus partidas."
                  : "Nivel " +
                    config.stage +
                    " · Fase " +
                    config.room +
                    " · " +
                    config.challenge +
                    " · Semilla " +
                    config.seed +
                    " · " +
                    (config.traps ? "Con trampas" : "Sin trampas")}
            </p>
          </div>
          {editing && !automatic && catalog && (
            <button
              className="lab-btn"
              onClick={() => {
                try {
                  localStorage.setItem(storageKey, JSON.stringify(config));
                } catch {
                  /* La prueba funciona sin almacenamiento. */
                }
                setAutomatic(true);
                fail("");
                window.scrollTo(0, 0);
              }}
              disabled={busy}
            >
              <ChartColumn size={20} />
              Simular combates
            </button>
          )}
          {!editing && view && (
            <nav>
              <button
                className="lab-btn"
                onClick={() => {
                  edit(true);
                  fail("");
                }}
                disabled={busy}
              >
                <Settings2 size={17} />
                Editar escenario
              </button>
              <button className="lab-btn" onClick={start} disabled={busy}>
                <RotateCcw size={17} />
                Reiniciar
              </button>
              <button
                className="lab-btn"
                disabled={!view.canBack || busy}
                onClick={() => send({ type: "back", revision: view.revision })}
              >
                <Undo2 size={17} />
                Volver un paso
              </button>
            </nav>
          )}
        </header>
        {error && (
          <div role="alert" className="lab-error">
            {error} {!catalog && <a href="/laboratorio">Volver a intentar</a>}
          </div>
        )}
        {!catalog && !error && <p role="status">Preparando el arsenal…</p>}
        {automatic && (
          <AutoLab
            config={config}
            close={() => {
              setAutomatic(false);
              window.scrollTo(0, 0);
            }}
          />
        )}
        {catalog && editing && !automatic && (
          <LabSetup
            config={config}
            catalog={catalog}
            update={update}
            busy={busy}
            start={start}
          />
        )}
        {catalog && map && !editing && view && (
          <>
            <LabFight
              key={view.token + view.revision}
              view={view}
              catalog={catalog}
              map={map}
              busy={busy}
              send={send}
              rolls={rolls}
              setRolls={setRolls}
            />
            <LabResults
              key={view.token}
              view={view}
              history={history}
              baseline={baseline}
            />
          </>
        )}
        <footer className="lab-foot">
          {automatic
            ? "Prueba temporal · Al salir se detiene el cálculo. Descargá el informe para conservarlo."
            : "Práctica individual · Sin reloj de turno · La práctica vence tras 30 minutos de inactividad. Al recargar se conserva el escenario inicial."}
        </footer>
      </div>
    </main>
  );
}
