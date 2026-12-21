import { useEffect, useMemo, useRef, useState } from "react";
import { demoFor } from "./ultimate-demo";
import { Pause, Play, RotateCcw, Upload, Crosshair, Film } from "lucide-react";
import { actorRecipes, classes, movementStepMs } from "@umbral/content";
import { flightPlan } from "../board/attack-flight";
import { drawGoblinStage, drawStage, loadClip } from "./stage";
import {
  designs,
  drawDesign,
  hasDesign,
  type DesignId,
} from "../animation/enemy-designs";
import "./studio.css";
import { drawMage, spells } from "../animation/mage";
import { drawWarrior, strikes } from "../animation/warrior";
import { drawPaladin } from "../animation/paladin";
import { necromancerArt } from "../board/necromancer-art";
import { supportArt } from "../board/support-art";
import { drawRanger } from "../animation/ranger";

const actors = { ...actorRecipes.enemies, ...actorRecipes.players };
type Actor = keyof typeof actors | DesignId;
const names: Record<Actor, string> = {
  "goblin-archer": "Goblin arquero",
  sentinel: designs.sentinel.name,
  "moon-specter": designs["moon-specter"].name,
  "crystal-guardian": designs["crystal-guardian"].name,
  "abyss-siren": designs["abyss-siren"].name,
  "cursed-willow": designs["cursed-willow"].name,
  selene: designs.selene.name,
  snake: designs.snake.name,
  wisp: designs.wisp.name,
  "final-boss": designs["final-boss"].name,
  goblin: "Goblin de las ruinas",
  ...(Object.fromEntries(
    Object.entries(classes).map(([key, value]) => [key, value.name]),
  ) as Record<keyof typeof classes, string>),
};
const labels: Record<string, string> = {
  idle: "Reposo",
  idleUp: "Reposo hacia arriba",
  idleDown: "Reposo hacia abajo",
  walk: "Caminata lateral",
  walkUp: "Caminata hacia arriba",
  walkDown: "Caminata hacia abajo",
  basic: "Ataque básico",
  special: "Especial",
  ultimate: "Ulti",
};
const center = { x: 4, y: 2 };
type Clip = Awaited<ReturnType<typeof loadClip>>;

function Proposal() {
  const [file, setFile] = useState<File>();
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!file) return;
    let active = true,
      objectURL = "";
    void file
      .slice(0, 10)
      .arrayBuffer()
      .then((buffer) => {
        if (!active) return;
        const data = new DataView(buffer);
        if (
          buffer.byteLength < 10 ||
          !/^GIF8[79]a/.test(new TextDecoder().decode(buffer)) ||
          data.getUint16(6, true) > 2048 ||
          data.getUint16(8, true) > 2048 ||
          file.size > 32 * 1024 * 1024
        ) {
          setError(true);
          return;
        }
        objectURL = URL.createObjectURL(file.slice(0, file.size, "image/gif"));
        setUrl(objectURL);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [file]);
  return (
    <aside>
      {url && !error ? (
        <>
          <h2>Propuesta</h2>
          <div className="sample">
            <img
              src={url}
              alt="Animación propuesta"
              onError={() => setError(true)}
            />
          </div>
          <p>{file?.name}</p>
          <p>El GIF se reproduce a su ritmo original.</p>
          <button
            onClick={() => {
              setFile(undefined);
              setUrl("");
            }}
          >
            Descartar
          </button>
        </>
      ) : (
        <>
          <Upload size={26} />
          <h2>Comparar un GIF</h2>
          <p>
            Abrí una versión nueva junto a la actual. Solo se verá en este
            navegador.
          </p>
          <button onClick={() => input.current?.click()}>
            Abrir GIF local
          </button>
          {error && (
            <p role="alert">
              Elegí un GIF válido de hasta 32 MB y 2048 × 2048 px.
            </p>
          )}
        </>
      )}
      <input
        hidden
        ref={input}
        type="file"
        accept="image/gif"
        onChange={(event) => {
          const selected = event.target.files?.[0];
          event.target.value = "";
          if (selected) {
            setError(false);
            setUrl("");
            setFile(selected);
          }
        }}
      />
    </aside>
  );
}

function Viewer({ id, action }: { id: Actor; action: string }) {
  const [multiple, setMultiple] = useState(
    () => new URLSearchParams(location.search).get("alcance") === "1",
  );
  const demo = useMemo(
    () => (action === "ultimate" ? demoFor(id) : undefined),
    [id, action],
  );
  const full = multiple && demo;
  const design = hasDesign(id) ? designs[id] : undefined;
  const mage = id === "mage";
  const spell = mage && Object.hasOwn(spells, action);
  const warrior = id === "warrior";
  const strike = warrior && Object.hasOwn(strikes, action);
  const support = id === "druid" || id === "bard" || id === "necromancer";
  const otherHero = id === "paladin" || id === "archer" || support;
  const area =
    id === "paladin" && (action === "special" || action === "ultimate");
  const aimedAttack = otherHero && !area && Object.hasOwn(strikes, action);
  const directed = spell || strike || aimedAttack;
  const [target, setTarget] = useState({
    x:
      center.x +
      (support && aimedAttack
        ? classes[id].range
        : spell || (id === "archer" && aimedAttack)
          ? 3
          : action === "basic"
            ? (design?.range ?? 1)
            : 1),
    y: 2,
  });
  const [effects, setEffects] = useState(true);
  const [phase, setPhase] = useState<1 | 2 | 3>(1);
  const [playing, setPlaying] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [speed, setSpeed] = useState(1);
  const [ms, setMs] = useState(0);
  const [clip, setClip] = useState<Clip>();
  const [gesture, setGesture] = useState<Clip>();
  const [error, setError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const refined = useRef<HTMLCanvasElement>(null);
  const goblin = id === "goblin";
  const goblinWalk = goblin && action === "walk";
  const melee = goblin && action === "basic";
  const compare =
    (otherHero && !support) ||
    warrior ||
    mage ||
    id === "goblin-archer" ||
    goblin ||
    !!design;
  const single =
    goblinWalk || (!!design && (id !== "wisp" || action === "walk"));
  const aimed = !!design && action === "basic";
  const expanded = (aimed && design.range === 3) || (support && aimedAttack);
  const rows = expanded ? 9 : 5;
  const plan =
    action === "basic" ? flightPlan(id, center, target, 1) : undefined;
  // Los destellos pueden extenderse hasta 58 px desde el centro de una
  // casilla del borde. El margen amplía el lienzo sin agregar destinos.
  const margin = !full && (spell || plan) ? 24 : 0;
  const width = 630 + 2 * margin;
  const height = rows * 70 + 2 * margin;
  const direction = plan?.action ?? action;
  useEffect(() => {
    if (single) return;
    let active = true;
    setClip(undefined);
    setError(false);
    setMs(0);
    void Promise.all([
      loadClip(id, direction),
      (spell && direction !== "basic") || (strike && direction === "special")
        ? loadClip(id, "basic")
        : undefined,
    ])
      .then(([value, pose]) => {
        if (active) {
          setGesture(pose);
          setClip(value);
        }
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [id, direction, single, spell, strike]);
  const end = single
    ? action === "walk"
      ? movementStepMs
      : action === "idle"
        ? 1200
        : 1100
    : (clip?.duration ?? 0) + (plan && effects ? 300 : 0);
  useEffect(() => {
    if (!playing || !end) return;
    let previous = performance.now(),
      frame = 0;
    function tick(now: number) {
      const dt = Math.max(0, now - previous) * speed;
      previous = now;
      setMs((t) => (t + dt) % end);
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [end, playing, speed]);
  useEffect(() => {
    if (support && refined.current && clip) {
      const fx = effects ? refined.current.getContext("2d") : null;
      const art = id === "necromancer" ? necromancerArt() : supportArt(id);
      art.render(
        refined.current,
        clip,
        action,
        ms / clip.duration,
        (target.x - center.x) * 70,
        (target.y - center.y) * 70,
        fx ?? undefined,
      );
      return;
    }
    if (canvas.current && clip)
      drawStage(canvas.current, clip, ms, target, effects);
    if (full && refined.current && clip) {
      full.draw(refined.current, gesture ?? clip, ms / clip.duration, effects);
      return;
    }
    if (
      refined.current &&
      (id === "warrior" || id === "archer" || id === "paladin") &&
      clip &&
      canvas.current
    ) {
      const draw =
        id === "warrior"
          ? drawWarrior
          : id === "archer"
            ? drawRanger
            : drawPaladin;
      draw(
        refined.current,
        canvas.current,
        gesture ?? clip,
        action,
        ms / clip.duration,
        target,
        effects,
      );
    } else if (refined.current && id === "mage" && clip)
      drawMage(
        refined.current,
        gesture ?? clip,
        action,
        ms,
        target,
        effects,
        canvas.current,
      );
    else if (refined.current && hasDesign(id))
      drawDesign(refined.current, id, action, ms, target, effects, phase);
    else if (refined.current && goblin)
      drawGoblinStage(refined.current, action, ms, target, effects);
    else if (refined.current && clip)
      drawStage(refined.current, clip, ms, target, effects, true);
  }, [clip, gesture, ms, target, effects, goblin, action, id, full, phase]);
  return (
    <div className={compare ? "workbench comparison" : "workbench"}>
      <section>
        <div className="views">
          {(single || support ? [true] : compare ? [false, true] : [false]).map(
            (draft) => (
              <div key={String(draft)}>
                {compare && (
                  <div className="view-title">
                    {draft ? "En juego" : "Original"}
                  </div>
                )}
                <div
                  className="stage"
                  style={{
                    aspectRatio: `${width} / ${height}`,
                    padding: `${(margin / width) * 100}%`,
                    gridTemplateRows: `repeat(${rows}, 1fr)`,
                    maxWidth: expanded ? "min(630px, 67vh)" : undefined,
                    marginInline: "auto",
                  }}
                >
                  {Array.from({ length: rows * 9 }, (_, i) => {
                    const x = i % 9,
                      row = Math.floor(i / 9),
                      y = row - (expanded ? 2 : 0),
                      distance =
                        Math.abs(x - center.x) + Math.abs(y - center.y),
                      selected =
                        !full &&
                        (!!plan || melee || aimed || (directed && draft)) &&
                        target.x === x &&
                        target.y === y;
                    return (
                      <button
                        key={i}
                        aria-label={`${draft ? "Destino" : "Casilla"} ${x + 1}, ${row + 1}`}
                        aria-pressed={selected}
                        disabled={
                          !!full ||
                          distance === 0 ||
                          (warrior ||
                          id === "paladin" ||
                          id === "archer" ||
                          id === "druid" ||
                          id === "necromancer" ||
                          id === "bard"
                            ? !directed ||
                              !draft ||
                              distance > classes[id].range
                            : mage
                              ? !spell || !draft
                              : design
                                ? !aimed || distance > design.range
                                : melee
                                  ? distance !== 1
                                  : !plan)
                        }
                        onClick={() => {
                          setTarget({ x, y });
                          setMs(0);
                        }}
                      >
                        {selected && <Crosshair size="44%" />}
                      </button>
                    );
                  })}
                  {clip || single ? (
                    <canvas
                      width={width}
                      height={height}
                      ref={draft ? refined : canvas}
                      aria-label={
                        draft
                          ? "Animación en juego"
                          : compare
                            ? "Animación original"
                            : "Animación actual"
                      }
                    />
                  ) : (
                    <p role="status">
                      {error ? "No se pudo cargar la animación." : "Cargando…"}
                    </p>
                  )}
                </div>
              </div>
            ),
          )}
        </div>
        <div className="transport">
          <div className="line">
            <span>
              {warrior
                ? (strikes[action] ?? labels[action])
                : mage
                  ? spell
                    ? spells[action]
                    : labels[action]
                  : design
                    ? action === "walk"
                      ? design.move
                      : action === "basic"
                        ? design.attack
                        : "Reposo"
                    : goblin
                      ? goblinWalk
                        ? "12 poses"
                        : melee
                          ? "4 → 11 poses"
                          : "4 → 8 poses"
                      : `${clip?.delays.length ?? 0} fotogramas`}
            </span>
            <span>
              {Math.round(ms)} / {end} ms
            </span>
          </div>
          <input
            aria-label="Tiempo"
            type="range"
            min={0}
            max={end}
            value={Math.min(ms, end)}
            onChange={(e) => {
              setPlaying(false);
              setMs(Number(e.target.value));
            }}
          />
          <div className="buttons">
            <button className="primary" onClick={() => setPlaying(!playing)}>
              {playing ? (
                <>
                  <Pause size={17} />
                  Pausar
                </>
              ) : (
                <>
                  <Play size={17} />
                  Reproducir
                </>
              )}
            </button>
            <button
              aria-label="Reiniciar"
              title="Reiniciar"
              onClick={() => {
                setMs(0);
                setPlaying(true);
              }}
            >
              <RotateCcw size={17} />
            </button>
            <select
              aria-label="Velocidad"
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
            >
              {[0.25, 0.5, 1, 1.5, 2].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
            {id === "selene" && aimed && (
              <select
                aria-label="Fase lunar"
                value={phase}
                onChange={(e) => {
                  setPhase(Number(e.target.value) as 1 | 2 | 3);
                  setMs(0);
                }}
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    Fase {n}
                  </option>
                ))}
              </select>
            )}
            {(action === "idle" || action === "walk") && (
              <label>
                <input
                  type="checkbox"
                  checked={target.x < center.x}
                  onChange={(e) =>
                    setTarget({ x: e.target.checked ? 3 : 5, y: 2 })
                  }
                />{" "}
                Mirar a la izquierda
              </label>
            )}
            {demo && (
              <label>
                <input
                  type="checkbox"
                  checked={multiple}
                  onChange={(e) => {
                    setMultiple(e.target.checked);
                    setMs(0);
                  }}
                />{" "}
                Varios enemigos
              </label>
            )}
            {(plan || melee || aimed || directed || area) && (
              <label>
                <input
                  type="checkbox"
                  checked={effects}
                  onChange={(e) => {
                    setEffects(e.target.checked);
                    setMs(0);
                  }}
                />{" "}
                Efectos
              </label>
            )}
          </div>
        </div>
      </section>
      {area && (
        <p>
          {action === "ultimate"
            ? "Juicio del guardián alcanza las ocho casillas vecinas en un solo lanzamiento."
            : "Impacto consagrado aumenta la armadura y la resistencia mágica del paladín un 75% y las de los aliados en las cuatro casillas contiguas un 25%."}
        </p>
      )}
      {full && <p>{full.description}</p>}
      {!full && aimedAttack && (
        <p>
          Elegí{" "}
          {support
            ? "un destino hasta " + classes[id].range + " casillas"
            : id === "archer"
              ? "un destino de una a tres casillas"
              : "una casilla vecina"}{" "}
          en «En juego». Desactivá «Efectos» para revisar el gesto.
        </p>
      )}
      {!full && strike && (
        <p>
          Elegí una casilla vecina en «En juego». Desactivá «Efectos» para
          revisar el movimiento de la espada.
        </p>
      )}
      {!full && spell && (
        <p>
          Elegí una casilla en «En juego». Desactivá «Efectos» para ver solo el
          gesto. La asignación de hechizos es provisional.
        </p>
      )}
      {melee && (
        <p>Elegí una de las cuatro casillas vecinas para dirigir el tajo.</p>
      )}
      {goblinWalk && (
        <p>El goblin usa este paso lateral también al subir y bajar.</p>
      )}
      {design && aimed && (
        <p>
          Elegí el objetivo a{" "}
          {design.range === 1
            ? "una casilla"
            : expanded
              ? "una, dos o tres casillas"
              : "una o dos casillas"}
          . Desactivá «Efectos» para revisar el gesto.
        </p>
      )}
      {plan && !design && (
        <p>
          Tocá una casilla para apuntar.{" "}
          {compare &&
            (Math.abs(target.x - center.x) + Math.abs(target.y - center.y) ===
            1 ? (
              "El blanco está a una casilla."
            ) : (
              <button
                onClick={() => {
                  setTarget({ x: 5, y: 2 });
                  setMs(0);
                }}
              >
                Probar a una casilla
              </button>
            ))}
        </p>
      )}
      <Proposal />
    </div>
  );
}

function DesignLink({ id, selected }: { id: DesignId; selected: boolean }) {
  const icon = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (icon.current)
      drawDesign(icon.current, id, "idle", 0, { x: 5, y: 2 }, false);
  }, [id]);
  return (
    <a
      href={`/animaciones?personaje=${id}`}
      aria-current={selected ? "page" : undefined}
    >
      <canvas ref={icon} width={160} height={190} aria-hidden="true" />
      {designs[id].name}
    </a>
  );
}

export function Studio() {
  const [id, setId] = useState<Actor>(() => {
    const value = new URLSearchParams(location.search).get("personaje");
    return value && Object.hasOwn(names, value)
      ? (value as Actor)
      : "goblin-archer";
  });
  const [action, setAction] = useState(() => {
    const requested = new URLSearchParams(location.search).get("animacion");
    if (!requested || !(id in actorRecipes.players)) return "basic";
    const recipe =
      actorRecipes.players[id as keyof typeof actorRecipes.players];
    return Object.hasOwn(recipe.clips, requested) ? requested : "basic";
  });
  useEffect(() => {
    document.title = "Umbral · Vista previa de animaciones";
  }, []);
  return (
    <main className="studio">
      <header>
        <Film size={21} /> UMBRAL <span>Vista previa</span>
      </header>
      <h1>Animaciones</h1>
      {hasDesign(id) && (
        <nav className="design-links" aria-label="Enemigos">
          {(Object.keys(designs) as DesignId[]).map((key) => (
            <DesignLink id={key} selected={id === key} key={key} />
          ))}
        </nav>
      )}
      <div className="pickers">
        <label>
          Personaje
          <select
            aria-label="Personaje"
            value={id}
            onChange={(e) => {
              setId(e.target.value as Actor);
              setAction("basic");
            }}
          >
            {(Object.keys(names) as Actor[]).map((k) => (
              <option key={k} value={k}>
                {names[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Animación
          <select
            aria-label="Animación"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            {Object.keys(labels)
              .filter((k) =>
                hasDesign(id)
                  ? ["idle", "basic", "walk"].includes(k)
                  : Object.hasOwn(actors[id].clips, k) ||
                    (id === "goblin" && k === "walk") ||
                    (id === "goblin-archer" &&
                      (k === "idleUp" || k === "idleDown")),
              )
              .map((k) => (
                <option key={k} value={k}>
                  {id === "necromancer" && necromancerArt().attacks[k]
                    ? necromancerArt().attacks[k]
                    : (id === "druid" || id === "bard") &&
                        supportArt(id).attacks[k]
                      ? supportArt(id).attacks[k]
                      : id === "warrior" && strikes[k]
                        ? strikes[k]
                        : id === "mage" && spells[k]
                          ? spells[k]
                          : hasDesign(id) && k === "walk"
                            ? designs[id].move
                            : labels[k]}
                </option>
              ))}
          </select>
        </label>
      </div>
      <Viewer key={id + action} id={id} action={action} />
      <footer>Esta vista no modifica personajes ni partidas.</footer>
    </main>
  );
}
