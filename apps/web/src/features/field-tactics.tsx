import type { Battlefield, EnemyView } from "@umbral/protocol";
import "./field-tactics.css";

export type Cell = { x: number; y: number };
export const same = (a: Cell, b?: Cell) => a.x === b?.x && a.y === b.y;
export const cellName = ({ x, y }: Cell) =>
  String.fromCharCode(65 + x) + (y + 1);
type Threat = Battlefield["threats"][number];
const facing = { N: "arriba", S: "abajo", E: "derecha", W: "izquierda" };
const intent = {
  strike: "Golpe",
  strong: "Golpe fuerte",
  move: "Avanza",
  stun: "Aturdido",
  idle: "En espera",
  raise: "Reanima",
};

export function tileInfo(
  field: Battlefield | undefined,
  cell: Cell,
  foe?: string,
  breakable?: boolean,
  enemies: Pick<EnemyView, "x" | "y" | "name" | "bound">[] = [],
) {
  const spirits = enemies.filter((e) => e.bound?.rounds && same(e, cell));
  const threat = foe && field?.threats.find((t) => t.enemyId === foe);
  const cover = field?.cover.some((c) => same(c, cell));
  const rubble = field?.rubble.some((c) => same(c, cell));
  return {
    description: [
      threat && "Mira hacia " + facing[threat.facing],
      threat && intent[threat.kind],
      cover && "Cobertura",
      rubble && "Escombros",
      breakable && "Derribar muro",
      ...spirits.map(
        (e) =>
          "Espíritu aliado de " +
          e.name +
          " · " +
          (e.bound?.rounds === 1 ? "1 ronda" : e.bound?.rounds + " rondas"),
      ),
    ]
      .filter(Boolean)
      .map((s) => " · " + s)
      .join(""),
    marks: (
      <>
        {cover && <em aria-hidden className="field-shield" />}
        {spirits.length > 0 && <em aria-hidden className="field-spirit" />}
        {threat && (
          <em
            aria-hidden
            className="field-front"
            data-face={threat.facing}
            data-intent={threat.kind}
          />
        )}
        {breakable && <em aria-hidden className="field-crack" />}
      </>
    ),
  };
}

export function hitHint(
  field: Battlefield | undefined,
  player: Cell & { id: string },
  foe: Cell & { id: string },
) {
  if (!field) return "";
  const rear = field.options
    .find((o) => o.playerId === player.id)
    ?.rear.includes(foe.id);
  const covered =
    Math.abs(player.x - foe.x) + Math.abs(player.y - foe.y) > 1 &&
    field.cover.some((c) => same(c, foe));
  return (rear ? " · Espalda +4" : "") + (covered ? " · Cobertura −3" : "");
}

export function Forecast({
  field,
  enemies,
  name,
  playerId,
}: {
  field: Battlefield;
  enemies: (Cell & { id: string; name: string })[];
  name: (id: string) => string | undefined;
  playerId?: string;
}) {
  function describe(t: Threat) {
    const e = enemies.find((e) => e.id === t.enemyId);
    if (!e) return null;
    const attack = t.kind === "strike" || t.kind === "strong";
    return (
      <li key={t.enemyId} data-incoming={attack && t.targetId === playerId}>
        <span>
          <b>{cellName(e)}</b> {e.name}
        </span>
        <span>
          {intent[t.kind]}
          {t.kind === "raise" &&
            " → " + enemies.find((e) => e.id === t.targetId)?.name}
          {!same(t.end, e) && " en " + cellName(t.end)}
          {attack &&
            t.targetId &&
            " → " + (t.targetId === playerId ? "vos" : name(t.targetId))}
        </span>
      </li>
    );
  }
  return (
    <section className="field-guide">
      <h3>Intenciones enemigas</h3>
      <p>
        Pronóstico desde las posiciones actuales. Puede cambiar tras cada
        acción.
      </p>
      <ul>{field.threats.map(describe)}</ul>
      <p>
        <b>Frente</b> La flecha señala hacia dónde mira el rival durante la
        ronda. Roja si ataca, dorada si avanza, verde si reanima y lila si está
        aturdido. Golpeá por detrás para sumar 4 de daño en lugar del flanqueo.
      </p>
      <p>
        <b>Escudo celeste</b> Junto a un muro, ambos bandos reciben 3 menos de
        daño por golpe directo desde más de una casilla.
      </p>
      <p>
        <b>Muros agrietados</b> En ataque, tocá un muro marcado y confirmá para
        abrir paso. Usás tu acción y se pierde la cobertura de ese muro.
      </p>
    </section>
  );
}
