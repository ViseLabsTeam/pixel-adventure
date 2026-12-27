import type { ReactNode } from "react";
import type {
  BattleOrder,
  EnemyView,
  GameView,
  PlayerView,
} from "@umbral/protocol";
import { assistNames } from "./assist-plan";
import { cellName, type Cell } from "./battle-map";
import { hitHint } from "./field-tactics";
import { skillCost, skillName } from "./skill-bar";

type Skill = Extract<BattleOrder, { kind: "attack" }>["ability"];

export function OrderCard({
  point,
  title,
  detail,
  danger,
  children,
}: {
  point?: Cell;
  title: string;
  detail?: string;
  danger?: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      id="plan-preview"
      className="plan-feedback order-preview"
      data-danger={!!danger}
      role="status"
      aria-atomic="true"
    >
      <div>
        {point && <span className="order-cell">{cellName(point)}</span>}
        <b title={title}>{title}</b>
        {children}
      </div>
      {detail && <span>{detail}</span>}
    </div>
  );
}

function blockedShot(player: PlayerView, foe: EnemyView, skill: Skill) {
  if (skill === "ultimate") {
    if (
      player.classId === "warrior" &&
      player.x !== foe.x &&
      player.y !== foe.y
    )
      return "Elegí un rival en tu fila o columna.";
    return "Fuera del alcance o de la trayectoria.";
  }
  const distance = Math.abs(player.x - foe.x) + Math.abs(player.y - foe.y);
  return distance > player.stats.range
    ? "A " + distance + " pasos · Tu alcance es " + player.stats.range
    : "Sin línea de tiro. Elegí otro rival.";
}

export function AttackPreview({
  game,
  player,
  skill,
  foe,
  order,
  walls,
  adjacent,
}: {
  game: GameView;
  player: PlayerView;
  skill: Skill;
  foe?: EnemyView;
  order?: BattleOrder;
  walls: boolean;
  adjacent: number;
}) {
  if (order?.kind === "break")
    return (
      <OrderCard
        title={"Muro " + cellName(order)}
        detail="Abrís paso y quitás cobertura. Sin ruleta."
      />
    );
  if (order?.kind === "revive") {
    const ally = game.players.find((p) => p.id === order.targetId)!;
    return (
      <OrderCard
        point={ally}
        title={"Auxiliar a " + ally.name}
        detail="Recupera el 30% de sus PV máximos."
      />
    );
  }
  const name = skillName(player.classId, skill);
  const cost = skillCost[skill];
  const attack = name + (cost ? " · ◆ " + cost : " · Gratis");
  if (player.classId === "paladin" && skill !== "basic") {
    const effect =
      skill === "special"
        ? "Defensas +75% para vos y +25% para aliados adyacentes."
        : adjacent
          ? "Golpe en área · " +
            (adjacent === 1 ? "1 rival" : adjacent + " rivales")
          : "Necesitás un rival junto a vos.";
    return <OrderCard title={attack} danger={!order} detail={effect} />;
  }
  if (!foe)
    return (
      <OrderCard
        title={name + " · Sin blanco"}
        danger
        detail={
          walls
            ? "Tocá un muro agrietado. Podés pasar."
            : "Probá otra habilidad. Podés pasar."
        }
      />
    );

  const shot = game.targets[foe.id];
  const preview = skill === "ultimate" ? shot?.ultimate : shot;
  const count =
    skill === "ultimate" ? shot?.ultimate?.targetIds.length : undefined;
  const detail = order
    ? attack +
      hitHint(game.field, player, foe) +
      (count ? " · " + count + (count === 1 ? " blanco" : " blancos") : "")
    : blockedShot(player, foe, skill);
  return (
    <OrderCard point={foe} title={foe.name} danger={!order} detail={detail}>
      <span>{foe.hp} PV</span>
      {order && preview?.valid && <strong>{preview.chance}% impacto</strong>}
    </OrderCard>
  );
}

// La vista proyecta una sola orden: la del dueño del control. No se deducen
// ataques de compañeros a partir de quién está listo o de sus señales.
export function confirmedOrder(
  game: GameView,
  player: PlayerView,
): { point?: Cell; text: string } | undefined {
  const plan = game.plan!;
  if (plan.step === "position") {
    const point = plan.moves.find((p) => p.playerId === player.id);
    return point && { point, text: "Destino " + cellName(point) };
  }
  const order = plan.order;
  if (!order) return;
  switch (order.kind) {
    case "pass":
      return { text: "Pasás esta ronda" };
    case "break":
      return { point: order, text: "Derribar muro " + cellName(order) };
    case "paladin":
      return { text: skillName(player.classId, order.ability) };
    case "assist":
    case "revive": {
      const point = game.players.find((p) => p.id === order.targetId);
      const verb =
        order.kind === "assist" ? assistNames[order.mode] : "Auxiliar";
      return { point, text: verb + " a " + (point?.name ?? "un aliado") };
    }
    case "attack": {
      const point = game.enemies.find((e) => e.id === order.targetId);
      const name = skillName(player.classId, order.ability);
      return { point, text: point ? name + " → " + point.name : name };
    }
  }
}
