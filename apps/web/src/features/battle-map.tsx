import type {
  EnemyView,
  GameView,
  PlayerView,
  SignalRequest,
} from "@umbral/protocol";
import { signalLabels } from "./signal-labels";
import {
  Crosshair,
  Crown,
  Cross,
  Sword,
  Shield,
  Sparkles,
  Swords,
} from "lucide-react";

import { cellName, same, tileInfo, type Cell } from "./field-tactics";
export { cellName, same, type Cell };
const roleIcons = {
  tank: Shield,
  rogue: Sword,
  ranged: Crosshair,
  support: Sparkles,
  boss: Crown,
};
const roles = {
  tank: "Tanque",
  rogue: "Pícaro",
  ranged: "Tirador",
  support: "Soporte",
  boss: "Jefe",
};
export const enemyRole = (e: EnemyView) => (e.role ? roles[e.role] : "Rival");

export function BattleMap({
  game,
  player,
  selection,
  area,
  canAttack,
  move,
  aim,
  breakWall,
  mark,
}: {
  game: GameView;
  player: PlayerView;
  selection?: Cell;
  area?: Cell[];
  canAttack?: (enemy: EnemyView) => boolean;
  move?: (point: Cell) => void;
  aim?: (enemy: EnemyView) => void;
  breakWall?: (cell: Cell) => void;
  mark?: { kind: SignalRequest["kind"]; send: (cell: Cell) => void };
}) {
  const plan = game.plan!;
  const possible =
    breakWall &&
    game.field?.options.find((o) => o.playerId === player.id)?.walls;
  const { width, height, walls, minX, minY } = game.map;
  const position = plan.step === "position";
  const signals = game.signals?.slice().reverse();
  return (
    <div
      className="plan-map"
      style={{ gridTemplateColumns: `repeat(${width},minmax(0,1fr))` }}
      role="group"
      aria-label={
        mark
          ? "Elegí dónde señalar"
          : position
            ? "Elegí tu destino"
            : "Campo de batalla"
      }
    >
      {Array.from({ length: width * height }, (_, i) => {
        const point = {
          x: minX + (i % width),
          y: minY + Math.floor(i / width),
        };
        const there = (p: Cell) => same(point, p);
        const wall = walls.some(there);
        const self = player.hp > 0 && there(player);
        const reserved = position && plan.moves.find(there);
        const ally = game.players.find((p) => p.hp > 0 && there(p));
        const fallen = game.players.find((p) => !p.hp && there(p));
        const enemy = game.enemies.find((e) => e.hp > 0 && there(e));
        const signal = signals?.find(there);
        const markable = mark && !wall && (mark.kind !== "target" || enemy);
        const danger = game.dangerTiles?.some(there);
        const spent = plan.sprung.some(there);
        const valid = !!move && plan.options.some(there) && !reserved;
        const shoot = !!enemy && !!aim && !!canAttack?.(enemy);
        const breakable = wall && possible?.some(there);
        const info = tileInfo(
          game.field,
          point,
          enemy?.id,
          breakable,
          game.enemies,
        );
        const chosen = same(point, selection);
        const Icon = enemy?.role ? roleIcons[enemy.role] : Swords;
        const label = wall
          ? "Muro"
          : enemy
            ? enemy.name + " · " + enemyRole(enemy) + " · " + enemy.hp + " PV"
            : reserved
              ? "Destino de " +
                game.players.find((p) => p.id === reserved.playerId)?.name
              : self
                ? "Tu posición"
                : ally
                  ? ally.name
                  : fallen
                    ? "Auxiliar a " + fallen.name
                    : valid
                      ? "Libre"
                      : "Suelo";
        const symbol = wall ? null : enemy ? (
          <Icon size={18} aria-hidden />
        ) : reserved ? (
          "J" +
          ((game.players.find((p) => p.id === reserved.playerId)?.slot ?? 0) +
            1)
        ) : self ? (
          "Yo"
        ) : ally ? (
          "J" + (ally.slot + 1)
        ) : fallen ? (
          <Cross size={16} />
        ) : chosen ? (
          "✦"
        ) : spent ? (
          <span className="plan-spent">×</span>
        ) : valid ? (
          "·"
        ) : null;
        const props = {
          className: "plan-cell",
          "data-content": wall
            ? "wall"
            : enemy
              ? "foe"
              : reserved
                ? "reserved"
                : self
                  ? "me"
                  : ally
                    ? "ally"
                    : fallen
                      ? "fallen"
                      : valid
                        ? "free"
                        : "floor",
          "data-hit": shoot,
          "data-break": !!breakable,
          "data-danger": !!danger,
          "data-area": area?.some(there),
          "data-selected": chosen,
          "data-signal": signal?.kind,
          "aria-label": [
            cellName(point),
            label + info.description,
            danger && "ataque de área",
            spent && "trampa gastada",
            signal &&
              signalLabels[signal.kind] +
                " de " +
                game.players.find((p) => p.id === signal.playerId)?.name,
          ]
            .filter(Boolean)
            .join(" · "),
        };
        return markable || valid || (enemy && aim) || breakable ? (
          <button
            key={i}
            type="button"
            {...props}
            aria-pressed={mark ? undefined : chosen}
            onClick={() =>
              mark
                ? mark.send(point)
                : breakable
                  ? breakWall?.(point)
                  : enemy
                    ? aim?.(enemy)
                    : move?.(point)
            }
          >
            {symbol}
            {info.marks}
          </button>
        ) : (
          <span key={i} role="img" {...props}>
            {symbol}
            {info.marks}
          </span>
        );
      })}
    </div>
  );
}
