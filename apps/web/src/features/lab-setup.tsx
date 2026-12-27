import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Minus,
  Dices,
  Swords,
  Trash2,
  Move,
  ArrowUp,
  Skull,
  Users,
} from "lucide-react";
import { actorRecipes, classes, type ClassId } from "@umbral/content";
import { maxPlayers, type LabCatalog, type LabConfig } from "@umbral/protocol";
import { designs, hasDesign } from "../board/forge-art";
import { drawGoblinPose } from "../animation/goblin-pose";
import { same, cellName, type Cell } from "./battle-map";
import "./lab-setup.css";

type Ground = LabCatalog["maps"][number];
type Team = "heroes" | "enemies";
type Choice = { team: Team; index: number };
type Setup = {
  config: LabConfig;
  catalog: LabCatalog;
  update: (next: LabConfig) => void;
  start: () => void;
  busy: boolean;
};
const heroIds = Object.keys(classes) as ClassId[];
const roles: Record<string, string> = {
  tank: "Tanque",
  rogue: "Pícaro",
  ranged: "Tirador",
  support: "Apoyo",
  boss: "Jefe",
};
const stages = ["Patio de las ruinas", "Santuario lunar", "Forjas del Abismo"];
const difficulties = {
  historia: "Historia",
  normal: "Normal",
  dificil: "Difícil",
  descabellado: "Descabellado",
  hardcore: "Hardcore",
  tontin: "Tontín",
};
const limit = 18;

// Las poses están centradas en los pies. Recortamos el espacio transparente
// una vez por especie para que entren tanto el eco como un jefe con su arma.
const portraits = new Map<string, HTMLCanvasElement>();
function pose(kind: string) {
  const saved = portraits.get(kind);
  if (saved) return saved;
  const frame = document.createElement("canvas");
  const size = (frame.width = frame.height = 200);
  const ctx = frame.getContext("2d");
  if (!ctx) return;
  ctx.translate(size / 2, size / 2);
  ctx.scale(-1, 1);
  if (kind === "goblin") drawGoblinPose(ctx, "idle", 0, 1, 0);
  else if (hasDesign(kind)) designs[kind].draw(ctx, "idle", 0, 70, 0, false);
  else return;
  const { data } = ctx.getImageData(0, 0, size, size);
  let left = size,
    top = size,
    right = 0,
    bottom = 0;
  for (let i = 0; i < size * size; i++) {
    if (!data[i * 4 + 3]) continue;
    const x = i % size,
      y = Math.floor(i / size);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (right < left) return;
  const cropped = document.createElement("canvas");
  cropped.width = right - left + 1;
  cropped.height = bottom - top + 1;
  cropped.getContext("2d")?.drawImage(frame, -left, -top);
  portraits.set(kind, cropped);
  return cropped;
}
export function LabEnemyPortrait({ kind }: { kind: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const target = ref.current;
    if (!target) return;
    const source = pose(kind);
    if (!source) return;
    target.width = source.width;
    target.height = source.height;
    target.getContext("2d")?.drawImage(source, 0, 0);
  }, [kind]);
  if (kind === "goblin-archer")
    return (
      <img
        className="lab-enemy-portrait"
        alt=""
        style={{ transform: "scaleX(-1)" }}
        src={
          "/assets/" +
          actorRecipes.enemies[kind].folder +
          "/generated/portrait.png"
        }
      />
    );
  if (!hasDesign(kind) && kind !== "goblin") return <Skull aria-hidden />;
  return <canvas className="lab-enemy-portrait" ref={ref} aria-hidden />;
}

function cells(map: Ground) {
  return Array.from({ length: map.width * map.height }, (_, i) => ({
    x: i % map.width,
    y: Math.floor(i / map.width),
  }));
}
function ground(c: LabConfig, catalog: LabCatalog) {
  return catalog.maps.find((m) => m.stage === c.stage && m.room === c.room)!;
}
// Al cambiar de sala, las unidades que todavía caben conservan su lugar.
function seat(c: LabConfig, catalog: LabCatalog): LabConfig {
  const map = ground(c, catalog);
  const free = cells(map).filter(
    (cell) => !map.walls.some((w) => same(w, cell)),
  );
  const units = [...c.heroes, ...c.enemies];
  const seated = units.map((p) => {
    const i = free.findIndex((cell) => same(cell, p));
    return i < 0 ? undefined : free.splice(i, 1)[0];
  });
  const positions = units.map((p, i) => {
    if (seated[i]) return seated[i];
    const distance = (cell: Cell) =>
      Math.abs(cell.x - p.x) + Math.abs(cell.y - p.y);
    free.sort((a, b) => distance(a) - distance(b));
    return free.shift()!;
  });
  return {
    ...c,
    heroes: c.heroes.map((p, i) => ({ ...p, ...positions[i] })),
    enemies: c.enemies.map((e, i) => ({
      ...e,
      ...positions[i + c.heroes.length],
    })),
  };
}
const presets = [
  { label: "Duelo", heroes: ["warrior"], foes: ["goblin"], room: 1 },
  {
    label: "Emboscada",
    heroes: ["paladin", "archer", "mage"],
    foes: [
      "sentinel",
      "goblin",
      "goblin",
      "wisp",
      "goblin-archer",
      "goblin-archer",
    ],
    room: 2,
  },
  {
    label: "Guardia real",
    heroes: ["warrior", "druid", "bard"],
    foes: ["final-boss", "goblin", "goblin", "goblin-archer"],
    room: 3,
  },
  {
    label: "Osario",
    heroes: ["necromancer"],
    foes: ["goblin", "sentinel", "goblin-archer"],
    room: 1,
    wounded: 0,
  },
] as const;
function example(
  c: LabConfig,
  preset: (typeof presets)[number],
  catalog: LabCatalog,
) {
  const { room, heroes, foes } = preset;
  return seat(
    {
      ...c,
      stage: 1,
      room,
      heroes: heroes.map((classId, i) => ({
        classId,
        hpPercent: 100,
        resource: catalog.maxResource,
        x: i ? 2 : 3,
        y: [3, 2, 4][i],
      })),
      enemies: foes.map((kind, i) => ({
        kind,
        hpPercent: "wounded" in preset && preset.wounded === i ? 1 : 100,
        light: false,
        x: room === 1 ? 4 : [6, 5, 5, 7, 8, 8][i],
        y: [3, 2, 4, 3, 2, 4][i],
      })),
    },
    catalog,
  );
}

function NumberField({
  label,
  min,
  max,
  value,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  value: number;
  onChange: (n: number) => void;
}) {
  const [draft, setDraft] = useState<string>();
  return (
    <label>
      {label}
      <input
        type="number"
        value={draft ?? value}
        min={min}
        max={max}
        inputMode="numeric"
        onChange={(e) => {
          const text = e.target.value;
          setDraft(text);
          const n = e.target.valueAsNumber;
          if (Number.isInteger(n) && n >= min && n <= max) onChange(n);
        }}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          if (Number.isFinite(n))
            onChange(Math.min(max, Math.max(min, Math.round(n))));
          setDraft(undefined);
        }}
        onFocus={(e) => e.target.select()}
      />
    </label>
  );
}

export function LabSetup({ config: c, catalog, update, start, busy }: Setup) {
  const [selection, select] = useState<Choice>({ team: "heroes", index: 0 });
  const [query, search] = useState("");
  const { team, index } = c[selection.team][selection.index]
    ? selection
    : { team: "heroes" as const, index: 0 };
  const current = c[team][index];
  const player = "classId" in current;
  const enemy = (kind: string) => catalog.enemies.find((e) => e.kind === kind)!;
  const roster = [
    ...c.heroes.map((p, index) => ({
      team: "heroes" as const,
      index,
      unit: p,
      name: classes[p.classId].name,
    })),
    ...c.enemies.map((e, index) => ({
      team: "enemies" as const,
      index,
      unit: e,
      name: enemy(e.kind).name,
    })),
  ];
  const map = ground(c, catalog);
  const filters = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  const matches = catalog.enemies.filter((e) =>
    filters(e.name + " " + roles[e.role]).includes(filters(query.trim())),
  );
  function edit(
    patch: Partial<
      Cell & { hpPercent: number; resource: number; light: boolean }
    >,
  ) {
    update({
      ...c,
      [team]: c[team].map((p, i) => (i === index ? { ...p, ...patch } : p)),
    });
  }
  function remove(side: Team, i: number) {
    if (c[side].length <= 1) return;
    update({ ...c, [side]: c[side].filter((_, id) => id !== i) });
    if (side === team)
      select({
        team,
        index: index > i ? index - 1 : Math.min(index, c[side].length - 2),
      });
  }
  function earlier() {
    if (!index) return;
    const units = [...c[team]];
    [units[index - 1], units[index]] = [units[index], units[index - 1]];
    update({ ...c, [team]: units });
    select({ team, index: index - 1 });
  }
  function addHero(classId: ClassId) {
    const pos = c.heroes.findIndex((p) => p.classId === classId);
    if (pos < 0) {
      if (c.heroes.length >= maxPlayers) return;
      const hero = {
        classId,
        hpPercent: 100,
        resource: catalog.maxResource,
        x: 2,
        y: 3,
      };
      update(seat({ ...c, heroes: [...c.heroes, hero] }, catalog));
    }
    select({ team: "heroes", index: pos < 0 ? c.heroes.length : pos });
  }
  function addEnemy(kind: string) {
    if (c.enemies.length >= limit) return;
    const foe = { kind, hpPercent: 100, light: false, x: map.width - 3, y: 3 };
    update(seat({ ...c, enemies: [...c.enemies, foe] }, catalog));
    select({ team: "enemies", index: c.enemies.length });
  }
  return (
    <fieldset
      className="lab-setup"
      disabled={busy}
      aria-label="Configurar combate"
    >
      <div className="ls-bar">
        <span>Formaciones rápidas</span>
        {presets.map((p) => (
          <button
            type="button"
            key={p.label}
            className="lab-btn"
            onClick={() => {
              update(example(c, p, catalog));
              select({ team: "heroes", index: 0 });
            }}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          className="lab-btn primary ls-start"
          onClick={start}
        >
          <Swords size={19} aria-hidden />
          {busy ? "Preparando…" : "Iniciar combate"}
        </button>
      </div>
      <div className="ls-columns">
        <div className="ls-party">
          <section className="ls-panel">
            <h2>
              <Users size={19} />
              Héroes{" "}
              <small>
                {c.heroes.length} / {maxPlayers}
              </small>
            </h2>
            <div className="ls-heroes">
              {heroIds.map((id) => {
                const hero = classes[id];
                const pos = c.heroes.findIndex((h) => h.classId === id);
                return (
                  <button
                    type="button"
                    key={id}
                    data-active={player && current.classId === id}
                    aria-pressed={pos >= 0}
                    disabled={pos < 0 && c.heroes.length >= maxPlayers}
                    aria-label={(pos >= 0 ? "Editar " : "Agregar ") + hero.name}
                    onClick={() => addHero(id)}
                  >
                    <img alt="" src={hero.portrait} />
                    <span>{hero.name}</span>
                    {pos < 0 ? (
                      <Plus size={15} aria-hidden />
                    ) : (
                      <b>{pos + 1}</b>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
          <section className="ls-panel ls-settings">
            <h2>Escenario</h2>
            <label>
              Mapa
              <select
                value={c.stage}
                onChange={(e) =>
                  update(
                    seat(
                      {
                        ...c,
                        stage: Number(e.target.value) as LabConfig["stage"],
                      },
                      catalog,
                    ),
                  )
                }
              >
                {stages.map((label, i) => (
                  <option key={label} value={i + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="ls-pair">
              <label>
                Fase
                <select
                  value={c.room}
                  onChange={(e) =>
                    update(
                      seat(
                        {
                          ...c,
                          room: Number(e.target.value) as LabConfig["room"],
                        },
                        catalog,
                      ),
                    )
                  }
                >
                  {[1, 2, 3].map((i) => (
                    <option key={i} value={i}>
                      {i}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Dificultad
                <select
                  value={c.challenge}
                  onChange={(e) =>
                    update({
                      ...c,
                      challenge: e.target.value as LabConfig["challenge"],
                    })
                  }
                >
                  {Object.entries(difficulties).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="ls-seed">
              <NumberField
                label="Semilla"
                value={c.seed}
                min={1}
                max={999999}
                onChange={(seed) => update({ ...c, seed })}
              />
              <button
                type="button"
                className="lab-btn"
                aria-label="Cambiar semilla al azar"
                onClick={() =>
                  update({ ...c, seed: 1 + Math.floor(Math.random() * 999999) })
                }
              >
                <Dices size={20} />
              </button>
            </div>
            <label className="ls-toggle">
              <input
                type="checkbox"
                checked={c.traps}
                onChange={(e) => update({ ...c, traps: e.target.checked })}
              />
              Trampas ocultas
            </label>
          </section>
        </div>
        <section className="ls-panel ls-field">
          <h2>
            Formación{" "}
            <small>
              {map.width} × {map.height}
            </small>
          </h2>
          <p>
            <Move size={16} />
            Elegí una unidad y tocá una casilla libre para moverla.
          </p>
          <div
            className="ls-grid"
            style={{
              gridTemplateColumns: "repeat(" + map.width + ",minmax(0,1fr))",
            }}
            role="group"
            aria-label="Posiciones iniciales"
          >
            {cells(map).map((cell) => {
              const found = roster.find((p) => same(cell, p.unit));
              const wall = map.walls.some((p) => same(cell, p));
              const label =
                cellName(cell) +
                " · " +
                (wall
                  ? "Muro"
                  : found
                    ? found.name + " " + (found.index + 1)
                    : "Libre");
              return (
                <button
                  type="button"
                  key={cellName(cell)}
                  disabled={wall}
                  aria-pressed={same(current, cell)}
                  data-side={found?.team}
                  title={label}
                  aria-label={label}
                  onClick={() =>
                    found
                      ? select({ team: found.team, index: found.index })
                      : edit(cell)
                  }
                >
                  {found && (
                    <>
                      {"classId" in found.unit ? (
                        <img
                          alt=""
                          src={classes[found.unit.classId].portrait}
                        />
                      ) : (
                        <LabEnemyPortrait kind={found.unit.kind} />
                      )}
                      <b>{found.index + 1}</b>
                    </>
                  )}
                </button>
              );
            })}
          </div>
          <div className="ls-unit" key={team + index} data-side={team}>
            <div className="ls-title">
              <strong>
                {index + 1} ·{" "}
                {player
                  ? classes[current.classId].name
                  : enemy(current.kind).name}
              </strong>
              <span>{cellName(current)}</span>
              <button
                type="button"
                className="lab-btn"
                aria-label="Adelantar en el orden"
                title="Adelantar en el orden"
                disabled={index === 0}
                onClick={earlier}
              >
                <ArrowUp size={17} />
              </button>
              <button
                type="button"
                className="lab-btn"
                aria-label="Quitar unidad"
                title="Quitar unidad"
                disabled={c[team].length === 1}
                onClick={() => remove(team, index)}
              >
                <Trash2 size={17} />
              </button>
            </div>
            <div className="ls-edit">
              <NumberField
                label="Vida inicial (%)"
                min={1}
                max={100}
                value={current.hpPercent}
                onChange={(hpPercent) => edit({ hpPercent })}
              />
              {player ? (
                <NumberField
                  label={"Recurso (máx. " + catalog.maxResource + ")"}
                  min={0}
                  max={catalog.maxResource}
                  value={current.resource}
                  onChange={(resource) => edit({ resource })}
                />
              ) : (
                <label className="ls-toggle">
                  <input
                    type="checkbox"
                    checked={current.light}
                    onChange={(e) => edit({ light: e.target.checked })}
                  />
                  Refuerzo ligero
                </label>
              )}
            </div>
          </div>
        </section>
        <section className="ls-panel ls-enemies">
          <h2>
            <Skull size={20} />
            Enemigos{" "}
            <small>
              {c.enemies.length} / {limit}
            </small>
          </h2>
          <input
            type="search"
            placeholder="Buscar por nombre o rol"
            aria-label="Buscar enemigo"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          <div className="ls-list">
            {!matches.length && <p>No hay coincidencias.</p>}
            {matches.map((e) => {
              const ids = c.enemies.flatMap((p, i) =>
                p.kind === e.kind ? [i] : [],
              );
              const active = !player && current.kind === e.kind;
              const last = ids[ids.length - 1];
              return (
                <div className="ls-entry" key={e.kind} data-active={active}>
                  <button
                    type="button"
                    className="ls-pick"
                    disabled={!ids.length && c.enemies.length >= limit}
                    title={
                      "Valores base · " +
                      e.maxHp +
                      " PV · Armadura " +
                      e.defense +
                      " · Resistencia " +
                      e.resistance
                    }
                    onClick={() =>
                      ids.length
                        ? select({
                            team: "enemies",
                            index:
                              ids[
                                active
                                  ? (ids.indexOf(index) + 1) % ids.length
                                  : 0
                              ],
                          })
                        : addEnemy(e.kind)
                    }
                  >
                    <LabEnemyPortrait kind={e.kind} />
                    <span>
                      {e.name}
                      <small>
                        {roles[e.role] ?? e.role} · {e.maxHp} PV base · Rango{" "}
                        {e.range}
                      </small>
                    </span>
                  </button>
                  <div className="ls-count">
                    {!!ids.length && (
                      <>
                        <button
                          type="button"
                          disabled={c.enemies.length === 1}
                          aria-label={"Quitar " + e.name}
                          onClick={() =>
                            remove("enemies", active ? index : last)
                          }
                        >
                          <Minus size={16} />
                        </button>
                        <b>{ids.length}</b>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={"Agregar " + e.name}
                      disabled={c.enemies.length >= limit}
                      onClick={() => addEnemy(e.kind)}
                    >
                      <Plus size={17} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </fieldset>
  );
}
