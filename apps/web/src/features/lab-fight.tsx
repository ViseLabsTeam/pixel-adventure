import { useState } from "react";
import { Dices, Footprints, Swords } from "lucide-react";
import { abilities, classes } from "@umbral/content";
import type {
  BattleOrder,
  LabView,
  LabInput,
  LabRolls,
  LabCatalog,
} from "@umbral/protocol";
import { effectSymbols } from "../ui/combat-effects";
import { LabEnemyPortrait } from "./lab-setup";
import { label } from "./lab-results";
import {
  Forecast,
  tileInfo,
  hitHint,
  cellName as square,
  same,
  type Cell,
} from "./field-tactics";

type Hero = LabView["heroes"][number];
type Skill = "basic" | "special" | "ultimate";
type Choices = Record<string, BattleOrder>;
function available(p: Hero, skill: Skill) {
  return p.targets.filter((t) => (skill === "ultimate" ? t.ultimate : t.valid));
}
function choose(p: Hero, skill: Skill, id?: string): BattleOrder {
  if (p.classId === "paladin" && skill !== "basic")
    return { kind: "paladin", ability: skill };
  const target =
    available(p, skill).find((t) => t.id === id) ?? available(p, skill)[0];
  return target
    ? { kind: "attack", ability: skill, targetId: target.id }
    : { kind: "pass" };
}
function RollControls({
  rolls,
  onChange,
}: {
  rolls: LabRolls;
  onChange: (r: LabRolls) => void;
}) {
  return (
    <div className="lab-rolls">
      <h3>
        <Dices size={18} /> Tiradas de la ronda
      </h3>
      <div>
        <label>
          Impacto aliado
          <select
            value={rolls.attack}
            onChange={(e) =>
              onChange({
                ...rolls,
                attack: e.target.value as LabRolls["attack"],
              })
            }
          >
            <option value="hit">Acertar</option>
            <option value="miss">Fallar</option>
            <option value="random">Al azar</option>
          </select>
        </label>
        <label>
          Defensa aliada
          <select
            value={rolls.defense}
            onChange={(e) =>
              onChange({
                ...rolls,
                defense: e.target.value as LabRolls["defense"],
              })
            }
          >
            <option value="take">Recibir golpe</option>
            <option value="dodge">Esquivar</option>
            <option value="counter">Contraatacar</option>
            <option value="random">Al azar</option>
          </select>
        </label>
        {([20, 6] as const).map((n) => (
          <label key={n}>
            D{n}
            <select
              value={rolls[n === 20 ? "d20" : "d6"]}
              onChange={(e) =>
                onChange({ ...rolls, ["d" + n]: Number(e.target.value) })
              }
            >
              <option value={0}>Azar</option>
              {Array.from({ length: n }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <small>
        Los dados se aplican a ambos bandos. La esquiva no evita marcas de área.{" "}
        {rolls.defense === "counter"
          ? "Sin zona azul, solo esquivás."
          : "Al azar se usa el tamaño del sector de la ruleta."}
      </small>
    </div>
  );
}

export function LabFight({
  view,
  catalog,
  map,
  busy,
  send,
  rolls,
  setRolls,
}: {
  view: LabView;
  catalog: LabCatalog;
  map: LabCatalog["maps"][number];
  busy: boolean;
  send: (input: LabInput) => void;
  rolls: LabRolls;
  setRolls: (r: LabRolls) => void;
}) {
  const live = view.heroes.filter((p) => p.hp > 0);
  const [selected, pick] = useState(live[0]?.id);
  const [moves, move] = useState<Record<string, Cell>>(() =>
    Object.fromEntries(live.map((p) => [p.id, { x: p.x, y: p.y }])),
  );
  const [orders, order] = useState<Choices>(() =>
    Object.fromEntries(live.map((p) => [p.id, choose(p, "basic")])),
  );
  const moving = view.step === "position",
    attacking = view.step === "attack";
  const hero = live.find((p) => p.id === selected);
  const wallOptions = (id: string) =>
    view.field?.options.find((o) => o.playerId === id)?.walls ?? [];
  const action = orders[selected];
  const skill = action && "ability" in action ? action.ability : "basic";
  const setOrder = (id: string, value: BattleOrder) =>
    order({ ...orders, [id]: value });
  const aim = action?.kind === "attack" ? action.targetId : undefined;
  const activeTarget = hero?.targets.find((t) => t.id === aim);
  const target = view.enemies.find((e) => e.id === aim);
  const submit = () => {
    const revision = view.revision;
    if (moving)
      send({
        type: "position",
        revision,
        commands: live.map((p) => ({ playerId: p.classId, ...moves[p.id] })),
      });
    if (attacking)
      send({
        type: "attack",
        revision,
        rolls,
        commands: live.map((p) => ({
          playerId: p.classId,
          order: orders[p.id],
        })),
      });
  };
  const units = [...view.heroes, ...view.enemies];
  const spirits = view.enemies.filter((e) => e.bound?.rounds);
  const done = !moving && !attacking;
  return (
    <>
      <div className="lab-fight">
        <section className="lab-panel">
          <div className="lab-line">
            <h2>
              {moving ? <Footprints /> : <Swords />}{" "}
              {moving
                ? "I · Posición"
                : attacking
                  ? "II · Ataque"
                  : view.step === "won"
                    ? "Victoria"
                    : "Derrota"}
            </h2>
            <b>Ronda {view.round}</b>
          </div>
          <p>
            {done
              ? "Revisá el informe o volvé un paso para ensayar otra decisión."
              : moving
                ? "Elegí un héroe y tocá una casilla verde. Sin cambios, conserva su lugar."
                : view.field
                  ? "Tocá un rival o un muro agrietado. También podés elegir la acción en las órdenes de cada héroe."
                  : "Tocá un enemigo marcado o elegilo en las órdenes de cada héroe."}
          </p>
          {!!spirits.length && (
            <p className="lab-spirits">
              <b>Espíritus aliados · {spirits.length}</b>
              {" · "}
              {spirits
                .map((e) => square(e) + " ×" + e.bound?.rounds)
                .join(" · ")}{" "}
              rondas
            </p>
          )}
          <div
            className="lab-board"
            style={{ gridTemplateColumns: "repeat(" + map.width + ",1fr)" }}
          >
            {Array.from({ length: map.width * map.height }, (_, i) => {
              const c = { x: i % map.width, y: Math.floor(i / map.width) };
              const here = (u: Cell) => same(u, c);
              const ally = live.find(here);
              const foe = view.enemies.find((e) => e.hp && here(e));
              const dest = moving
                ? live.find((p) => here(moves[p.id]) && !here(p))
                : undefined;
              const step =
                !!hero &&
                moving &&
                hero.moves.some(here) &&
                (!dest || dest === hero);
              const shot =
                !!hero &&
                attacking &&
                foe &&
                available(hero, skill).some((t) => t.id === foe.id) &&
                !(hero.classId === "paladin" && skill !== "basic");
              const wall = map.walls.some(here) && !view.broken?.some(here);
              const breakable =
                wall && attacking && !!hero && wallOptions(hero.id).some(here);
              const info = tileInfo(view.field, c, foe?.id, breakable, spirits);
              const marked =
                foe &&
                (foe.id === aim ||
                  (skill === "ultimate" &&
                    (activeTarget?.area.includes(foe.id) ||
                      (hero?.classId === "paladin" &&
                        Math.max(
                          Math.abs(foe.x - hero.x),
                          Math.abs(foe.y - hero.y),
                        ) === 1))));
              const unit = ally ?? foe;
              const text =
                square(c) +
                (unit
                  ? " · " + label(view, unit.id) + " · " + unit.hp + " PV"
                  : dest
                    ? " · Destino de " + label(view, dest.id)
                    : wall
                      ? " · Muro"
                      : "") +
                info.description;
              return (
                <button
                  key={i}
                  title={text}
                  aria-label={text}
                  disabled={
                    done || !(ally || step || shot || dest || breakable)
                  }
                  data-tile={
                    wall
                      ? "wall"
                      : ally
                        ? "ally"
                        : foe
                          ? "foe"
                          : dest
                            ? "reserved"
                            : step
                              ? "free"
                              : "empty"
                  }
                  data-target={!!shot || breakable}
                  data-active={
                    !!marked ||
                    (breakable && action.kind === "break" && here(action)) ||
                    (ally?.id === hero?.id && !!ally) ||
                    (dest === hero && !!dest)
                  }
                  onClick={() => {
                    if (ally && ally !== hero) pick(ally.id);
                    else if (hero && breakable)
                      setOrder(hero.id, { kind: "break", ...c });
                    else if (hero && step) move({ ...moves, [hero.id]: c });
                    else if (hero && shot && foe)
                      setOrder(hero.id, choose(hero, skill, foe.id));
                    else if (dest) pick(dest.id);
                  }}
                >
                  {ally ? (
                    <img src={classes[ally.classId].portrait} alt="" />
                  ) : foe ? (
                    <LabEnemyPortrait kind={foe.kind} />
                  ) : dest ? (
                    <b>{square(c)}</b>
                  ) : view.sprung.some(here) ? (
                    "×"
                  ) : step ? (
                    "·"
                  ) : (
                    ""
                  )}
                  {info.marks}
                  {unit && (
                    <span>
                      <i
                        style={{ width: (100 * unit.hp) / unit.maxHp + "%" }}
                      />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {hero && !done && (
            <div className="lab-caption">
              <b>{label(view, hero.id)}</b> ·{" "}
              {moving
                ? square(hero) + " → " + square(moves[hero.id])
                : aim
                  ? label(view, aim) + " · " + activeTarget?.chance + "% verde"
                  : action.kind === "break"
                    ? "Derribar muro " + square(action)
                    : action.kind === "pass"
                      ? "Pasar"
                      : "Acción de grupo"}
            </div>
          )}
          {view.field && (
            <details>
              <summary>Tácticas · Intenciones y cobertura</summary>
              <Forecast
                field={view.field}
                enemies={view.enemies}
                name={(id) => label(view, id)}
              />
            </details>
          )}
        </section>
        <section className="lab-panel lab-command">
          <h2>{done ? "Resultado" : "Órdenes del grupo"}</h2>
          {done ? (
            <p>
              {view.step === "won"
                ? "Todos los enemigos cayeron."
                : "La compañía cayó."}{" "}
              La práctica termina en esta sala. La ficha incluye las subidas de
              nivel, que pueden aumentar los PV. El informe muestra la vida al
              recibir cada golpe. No se guarda progreso.
            </p>
          ) : (
            <>
              {live.map((p) => {
                const o = orders[p.id];
                const walls = wallOptions(p.id);
                const skill = "ability" in o ? o.ability : "basic";
                const guard = p.classId === "paladin";
                const near = view.enemies.some(
                  (e) =>
                    e.hp &&
                    Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) === 1,
                );
                const aid = view.heroes.filter(
                  (a) =>
                    !a.hp && Math.abs(a.x - p.x) + Math.abs(a.y - p.y) <= 1,
                );
                return (
                  <div
                    key={p.id}
                    className="lab-order"
                    data-active={selected === p.id}
                    onFocus={() => pick(p.id)}
                  >
                    <button
                      onClick={() => pick(p.id)}
                      aria-pressed={selected === p.id}
                    >
                      <img alt="" src={classes[p.classId].portrait} />
                      <b>{classes[p.classId].name}</b>
                      <span>
                        {p.hp}/{p.maxHp} PV · ◆ {p.resource}
                      </span>
                      {moving && <b>{square(moves[p.id])}</b>}
                    </button>
                    {attacking && (
                      <div>
                        <select
                          aria-label={"Acción de " + label(view, p.id)}
                          value={
                            o.kind === "break"
                              ? "wall-" + square(o)
                              : o.kind === "pass"
                                ? "pass"
                                : o.kind === "revive"
                                  ? "aid-" + o.targetId
                                  : skill
                          }
                          onChange={(e) => {
                            const value = e.target.value;
                            const wall = walls.find(
                              (w) => "wall-" + square(w) === value,
                            );
                            setOrder(
                              p.id,
                              wall
                                ? { kind: "break", ...wall }
                                : value === "pass"
                                  ? { kind: "pass" }
                                  : value.startsWith("aid-")
                                    ? {
                                        kind: "revive",
                                        targetId: value.slice(4),
                                      }
                                    : choose(
                                        p,
                                        value as Skill,
                                        o.kind === "attack"
                                          ? o.targetId
                                          : undefined,
                                      ),
                            );
                          }}
                        >
                          {(["basic", "special", "ultimate"] as const).map(
                            (a) => {
                              const cost =
                                a === "basic"
                                  ? 0
                                  : a === "special"
                                    ? catalog.specialCost
                                    : catalog.ultimateCost;
                              const valid =
                                guard && a !== "basic"
                                  ? a === "special" || near
                                  : available(p, a).length > 0;
                              return (
                                <option
                                  key={a}
                                  value={a}
                                  disabled={!valid || p.resource < cost}
                                >
                                  {a === "basic"
                                    ? "Básico"
                                    : a === "special"
                                      ? "Especial"
                                      : "Ulti"}{" "}
                                  ·{" "}
                                  {a === "basic"
                                    ? classes[p.classId].attack
                                    : abilities[p.classId][a]}
                                  {!valid
                                    ? " · Sin blanco"
                                    : cost
                                      ? " · " + cost
                                      : ""}
                                </option>
                              );
                            },
                          )}
                          {aid.map((a) => (
                            <option key={a.id} value={"aid-" + a.id}>
                              Auxiliar a {label(view, a.id)}
                            </option>
                          ))}
                          {walls.map((w) => (
                            <option key={square(w)} value={"wall-" + square(w)}>
                              Derribar muro {square(w)}
                            </option>
                          ))}
                          <option value="pass">Pasar</option>
                        </select>
                        {o.kind === "attack" ? (
                          <select
                            aria-label={"Objetivo de " + label(view, p.id)}
                            value={o.targetId}
                            onChange={(e) =>
                              setOrder(p.id, { ...o, targetId: e.target.value })
                            }
                          >
                            {available(p, skill).map((t) => (
                              <option key={t.id} value={t.id}>
                                {label(view, t.id)} · {t.chance}%
                              </option>
                            ))}
                          </select>
                        ) : (
                          <small>
                            {o.kind === "break"
                              ? "Abrir paso · Sin tirada"
                              : o.kind === "pass"
                                ? "Sin ataque"
                                : o.kind === "revive"
                                  ? "Auxilio"
                                  : skill === "special"
                                    ? "Protección"
                                    : "Área adyacente"}
                          </small>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {attacking ? (
                <>
                  {target && (
                    <div className="lab-focus">
                      <div>
                        <LabEnemyPortrait kind={target.kind} />
                      </div>
                      <div>
                        <b>
                          {target.name} · {square(target)}
                          {hero && hitHint(view.field, hero, target)}
                        </b>
                        <div>
                          {target.hp}/{target.maxHp} PV · Armadura{" "}
                          {target.defense} · Resistencia {target.resistance}
                        </div>
                        <small>
                          Rango {target.range} · Esquiva {target.dodge} ·
                          Agilidad {target.agility}
                          {target.boost > 0 ? " · Apoyo +" + target.boost : ""}
                        </small>
                        {skill === "ultimate" &&
                          activeTarget &&
                          activeTarget.area.length > 1 && (
                            <div>
                              Alcanzaría a{" "}
                              {activeTarget.area
                                .map((id) => label(view, id))
                                .join(", ")}
                            </div>
                          )}
                      </div>
                    </div>
                  )}
                  <RollControls rolls={rolls} onChange={setRolls} />
                </>
              ) : (
                <p>
                  Sin reloj. Podés mover hasta cuatro casillas por héroe. Tocá
                  su retrato de origen para cancelar un movimiento.
                </p>
              )}
              <button
                className="lab-btn primary"
                disabled={busy}
                onClick={submit}
              >
                {moving ? "Confirmar posiciones" : "Resolver ronda"} →
              </button>
            </>
          )}
        </section>
      </div>
      <details className="lab-panel lab-roster">
        <summary>
          Fichas de combate · Héroes en pie {live.length}/{view.heroes.length} ·
          Enemigos en pie {view.enemies.filter((e) => e.hp).length}/
          {view.enemies.length}
        </summary>
        <div className="lab-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Unidad",
                  "Casilla",
                  "PV",
                  "Armadura",
                  "Res. mágica",
                  "Puntería",
                  "Esquiva",
                  "Agilidad",
                  "Rango",
                  "Efectos",
                ].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {units.map((u) => (
                <tr key={u.id}>
                  <td>{label(view, u.id)}</td>
                  <td>{square(u)}</td>
                  <td>
                    {u.hp}/{u.maxHp}
                  </td>
                  <td>{u.defense}</td>
                  <td>{u.resistance}</td>
                  <td>{u.accuracy}</td>
                  <td>{u.dodge}</td>
                  <td>{u.agility}</td>
                  <td>{u.range}</td>
                  <td>
                    {[
                      ...u.effects.map((s) => {
                        const [key, n] = s.split(" · ");
                        return (
                          (effectSymbols[key as keyof typeof effectSymbols]
                            ?.name ?? key) +
                          " · " +
                          n
                        );
                      }),
                      "boost" in u && u.boost ? "Apoyo +" + u.boost : "",
                    ]
                      .filter(Boolean)
                      .join(", ") || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
