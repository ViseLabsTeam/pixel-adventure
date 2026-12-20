import { useEffect, useState } from "react";
import { classes } from "@umbral/content";
import type { EnemyView, GameView, PlayerView } from "@umbral/protocol";
import { travelerName, turnSeconds } from "../ui/party";
import { ComboHint } from "./elite-combos";

type Ability = NonNullable<GameView["pendingAttack"]>["ability"];

function distance(a: PlayerView, b: EnemyView | PlayerView) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

// La validez siempre viene de la mesa. La distancia es un mínimo,
// no una ruta que garantice el paso por paredes u otras fichas.
export function outOfRange(player: PlayerView, enemy: EnemyView) {
  return distance(player, enemy) > player.stats.range;
}

function aimHint(player: PlayerView, enemy: EnemyView, ability: Ability) {
  if (ability === "ultimate") return "Fuera de alcance o sin línea de tiro";
  const missing = distance(player, enemy) - player.stats.range;
  return missing > 0
    ? `Acercate ${missing} ${missing === 1 ? "casilla" : "casillas"}`
    : "Sin línea de tiro";
}

export function turnAdvice(
  game: GameView,
  player: PlayerView,
  ability: Ability,
  target: EnemyView | undefined,
  ready: {
    roll: boolean;
    move: boolean;
    attack: boolean;
    damage: boolean;
    danger: boolean;
    waiting: boolean;
    busy: boolean;
  },
) {
  if (game.paused) return "Partida en pausa";
  if (game.wheel) {
    if (game.wheel.playerId !== player.id) return "Ruleta en curso";
    return game.wheel.kind === "attack" ? "¡Apuntá!" : "¡Esquivá!";
  }
  if (ready.busy) return "Esperando a la mesa";
  if (ready.waiting) {
    if (!player.hp) return "Esperá el auxilio del grupo";
    if (player.crossed) return "Esperando al grupo";
    if (ready.danger) return "¡Tu casilla está en peligro!";
    return "Prepará tu próxima jugada";
  }
  if (ready.damage) return "Tirá el dado de daño";
  if (ready.danger && (ready.roll || ready.move))
    return ready.roll
      ? "¡Peligro! Tirá para moverte"
      : "¡Salí de la casilla en peligro!";
  if (
    game.dungeon &&
    !game.actionUsed &&
    game.players.some(
      (p) => p.hp === 0 && !p.crossed && distance(player, p) <= 1,
    )
  )
    return "Podés auxiliar a un aliado";
  if (ready.attack)
    return player.classId === "paladin" && ability !== "basic"
      ? ability === "special"
        ? "Activá la protección del grupo"
        : "Golpeá a los enemigos vecinos"
      : "Atacá al objetivo";
  if (ready.roll) return "Tirá para moverte";
  if (game.actionUsed)
    return ready.move ? "Movete o finalizá tu turno" : "Acción realizada";
  if (player.classId === "paladin" && ability === "ultimate")
    return "La ulti requiere un enemigo vecino";
  if (target) {
    const shot = game.targets[target.id];
    const aim = ability === "ultimate" ? shot?.ultimate : shot;
    if (aim && !aim.valid) return aimHint(player, target, ability);
  }
  return ready.move
    ? "Movete con las flechas"
    : "Elegí una acción o pasá el turno";
}

export function TurnClock({
  game,
  receivedAt,
}: {
  game: GameView;
  receivedAt: number;
}) {
  const [seconds, setSeconds] = useState(() =>
    turnSeconds(game, performance.now() - receivedAt),
  );
  useEffect(() => {
    const update = () =>
      setSeconds(turnSeconds(game, performance.now() - receivedAt));
    update();
    if (game.turnDeadlineAt === null) return;
    const timer = window.setInterval(update, 200);
    return () => window.clearInterval(timer);
  }, [game.turnDeadlineAt, game.turnRemainingMs, game.serverNow, receivedAt]);
  return (
    <span
      role="timer"
      aria-label="Tiempo del turno"
      data-urgent={game.turnDeadlineAt !== null && seconds <= 5}
    >
      {String(Math.floor(seconds / 60)).padStart(2, "0")}:
      {String(seconds % 60).padStart(2, "0")}
    </span>
  );
}

export function WatchPanel({
  game,
  player,
}: {
  game: GameView;
  player: PlayerView;
}) {
  const current = game.players.find((p) => p.id === game.activePlayerId);
  const next = game.players.find(
    (p) =>
      p.hp > 0 &&
      !p.crossed &&
      (game.wheel?.kind === "dodge" || (current && p.slot > current.slot)),
  );
  return (
    <section className="watch-panel" aria-label="Orden de la ronda">
      <h2>
        {game.wheel?.kind === "dodge" ? "Fase enemiga" : `Ronda ${game.round}`}
      </h2>
      <ol>
        {game.players.map((p) => (
          <li
            key={p.id}
            data-fallen={!p.hp || p.crossed}
            aria-current={
              current?.id === p.id && game.wheel?.kind !== "dodge"
                ? "step"
                : undefined
            }
            title={p.name}
          >
            <img alt={p.name} src={classes[p.classId].idlePortrait} />
            <span>{p.id === player.id ? "Vos" : `J${p.slot + 1}`}</span>
          </li>
        ))}
      </ol>
      <strong>
        {!next
          ? "Sigue la fase enemiga"
          : next.id === player.id
            ? "¡Seguís vos!"
            : `Sigue ${travelerName(next, game.players.length)}`}
      </strong>
      <p>Verde para esquivar. Si hay azul, ahí también contraatacás.</p>
      <ComboHint player={player} game={game} />
    </section>
  );
}
