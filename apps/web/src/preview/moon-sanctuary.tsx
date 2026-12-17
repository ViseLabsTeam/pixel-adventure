import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Grid3X3,
  Gem,
  RotateCcw,
  Route,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { moonSanctuary as map, moonSites } from "@umbral/content";
import { createMoonBoard, same, start, type MoonOptions } from "./moon-board";
import { MoonDetail, MoonRoster } from "./moon-detail";
import type { Watcher } from "./moon-watchers";
import { MoonSiteDetail } from "./moon-site-detail";
import { placeAt, type MoonPlace } from "./moon-places";
import "./moon-sanctuary.css";

function Crest() {
  return (
    <svg
      className="moon-crest"
      viewBox="0 0 46 38"
      shapeRendering="crispEdges"
      aria-hidden
    >
      <path
        fill="#f1cd88"
        d="M16 1h9v2h-5v3h-4v4h-2v9h2v4h4v2h9v-2h4v-4h2v7h-3v4h-5v2H14v-2H9v-4H6v-6H4v-8h2V8h3V5h4V3h3z"
      />
      <path fill="#b98155" d="M6 20h2v5h4v3h5v2h10v2H14v-2H9v-4H6z" />
      <path
        fill="#7ff7ea"
        d="M30 3h2v5h3v2h4v2h-4v2h-3v5h-2v-5h-3v-2h-4v-2h4V8h3zM41 22h2v2h2v2h-2v2h-2v-2h-2v-2h2z"
      />
      <path fill="#fff6cc" d="M30 9h2v4h-2zM17 3h3v2h-3zM12 6h3v2h-3z" />
    </svg>
  );
}

export function MoonSanctuary() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<ReturnType<typeof createMoonBoard> | null>(null);
  const [journey, setJourney] = useState(start);
  const [ready, setReady] = useState<boolean | null>(null);
  const [visible, setVisible] = useState(true);
  const [selected, inspect] = useState<Watcher | MoonPlace | null>(null);
  const [options, setOptions] = useState<MoonOptions>({
    zoom: false,
    grid: false,
    route: false,
  });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    document.title = map.name + " · Umbral";
    setReady(null);
    setJourney(start);
    setVisible(true);
    const scene = createMoonBoard(
      canvas.current!,
      setJourney,
      setReady,
      inspect,
    );
    board.current = scene;
    return () => {
      scene.dispose();
      board.current = null;
    };
  }, [attempt]);
  useEffect(() => {
    board.current?.configure(options);
  }, [options, attempt]);
  const moving = journey.remaining > 0;
  const arrived = !moving && same(journey.cell, map.exit);
  const toggle = (key: keyof MoonOptions) =>
    setOptions((value) => ({ ...value, [key]: !value[key] }));
  return (
    <main className="moon-page">
      <div className="moon-layout">
        <header className="moon-heading">
          <Crest />
          <span>Vista previa · Nivel 2</span>
          <h1>{map.name}</h1>
        </header>
        <div className="moon-frame">
          <canvas
            ref={canvas}
            width={map.width * map.tileSize}
            height={map.height * map.tileSize}
            tabIndex={0}
            data-testid="moon-map"
            data-x={journey.cell.x}
            data-y={journey.cell.y}
            data-moving={moving}
            data-arrived={arrived}
            data-ready={!!ready}
            aria-label={"Mapa de " + map.name}
            aria-describedby="moon-instructions"
          >
            {map.name}
          </canvas>
          {ready !== true && (
            <div className="moon-loading" role="status">
              {ready === null ? (
                "Abriendo el santuario…"
              ) : (
                <>
                  No se pudo cargar el santuario.
                  <button onClick={() => retry((n) => n + 1)}>
                    Reintentar
                  </button>
                </>
              )}
            </div>
          )}
        </div>
        <section className="moon-controls" aria-label="Exploración">
          <div className="moon-location" data-arrived={arrived}>
            <span role="status">{journey.message}</span>
            <small>
              {moving
                ? `${journey.remaining} ${journey.remaining === 1 ? "paso" : "pasos"}`
                : `X ${journey.cell.x} · Y ${journey.cell.y}`}
            </small>
          </div>
          <p id="moon-instructions">
            Caminá con un toque, flechas o WASD. Tocá un objeto o enemigo para
            conocerlo.
          </p>
          <MoonRoster
            visible={visible}
            inspect={inspect}
            toggle={() => {
              if (board.current?.showEnemies(!visible)) setVisible(!visible);
            }}
          />
          <div className="moon-switches">
            <button
              data-testid="moon-zoom"
              aria-pressed={options.zoom}
              aria-label={options.zoom ? "Mapa completo" : "Acercar y seguir"}
              onClick={() => toggle("zoom")}
            >
              {options.zoom ? <ZoomOut aria-hidden /> : <ZoomIn aria-hidden />}
              <span>{options.zoom ? "Mapa completo" : "Acercar y seguir"}</span>
            </button>
            <button
              data-testid="moon-sites"
              aria-haspopup="dialog"
              disabled={!ready}
              onClick={() => inspect(placeAt(journey.cell) ?? moonSites[0])}
            >
              <Gem aria-hidden /> Objetos
            </button>
            <button
              data-testid="moon-grid"
              aria-pressed={options.grid}
              onClick={() => toggle("grid")}
            >
              <Grid3X3 aria-hidden />
              Grilla
            </button>
            <button
              data-testid="moon-route"
              aria-pressed={options.route}
              onClick={() => toggle("route")}
              aria-label="Ruta sugerida a la salida"
            >
              <Route aria-hidden />
              Ruta
            </button>
          </div>
          <div className="moon-destinations">
            <button
              disabled={!ready}
              onClick={() => board.current?.walk(map.fountain)}
              aria-label="Caminar a la fuente lunar"
            >
              <i aria-hidden />
              Fuente lunar <ArrowUpRight aria-hidden />
            </button>
            <button
              disabled={!ready}
              onClick={() => board.current?.walk(map.exit)}
              aria-label="Caminar a la salida norte"
            >
              <i aria-hidden />
              Salida norte <ArrowUpRight aria-hidden />
            </button>
          </div>
          <div className="moon-start">
            <button
              className="moon-reset"
              data-testid="moon-reset"
              onClick={() => board.current?.reset()}
            >
              <RotateCcw aria-hidden /> Volver al inicio
            </button>
            <a className="moon-action" href="/#/santuario">
              Jugar nivel 2 <ArrowUpRight size={16} aria-hidden />
            </a>
          </div>
        </section>
      </div>
      {selected &&
        ("kind" in selected ? (
          <MoonSiteDetail
            site={selected}
            origin={journey.cell}
            enemies={visible}
            select={inspect}
            close={() => inspect(null)}
            visit={() => {
              board.current?.walk(selected);
              inspect(null);
            }}
          />
        ) : (
          <MoonDetail enemy={selected} close={() => inspect(null)} />
        ))}
    </main>
  );
}
