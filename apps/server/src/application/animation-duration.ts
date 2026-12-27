import {
  actorRecipes,
  animationTimings,
  combatPresentation,
  diceTimings,
  movementStepMs,
} from "@umbral/content";
import type { Game, Action } from "@umbral/core";
import { battleSpeed } from "@umbral/protocol";

export function animationDuration(
  previous: Game,
  next: Game,
  action: Action,
  playerId: string | null,
) {
  const duration = presentationTime(previous, next, action, playerId);
  return previous.plan ? Math.ceil(duration / battleSpeed) : duration;
}

function presentationTime(
  previous: Game,
  next: Game,
  action: Action,
  playerId: string | null,
) {
  // Al salir del lobby o cambiar de sala se crea otra formación. Compartir
  // un identificador con la anterior no implica un desplazamiento.
  if (
    action.type === "START" ||
    action.type === "READY_ROOM" ||
    action.type === "READY_ABSENT" ||
    action.type === "REMATCH" ||
    action.type === "HOST_DUEL"
  )
    return 0;
  if (action.type === "REVIVE") return 1200;
  // Los desplazamientos confirmados se presentan en paralelo en el tablero.
  if (previous.plan?.step === "position") {
    const moved = next.players.some((p, i) => {
      const old = previous.players[i];
      return old && (old.x !== p.x || old.y !== p.y);
    });
    return moved ? movementStepMs : 0;
  }
  if (action.type === "ADVANCE_PLAN") {
    // El resultado confirmado manda: una orden puede quedar sin blanco.
    const fresh = next.events.filter((e) =>
      e.id.startsWith(`${next.id}:${next.revision}:`),
    );
    if (fresh.some((e) => e.kind === "CONSECRATED_IMPACT"))
      return animationTimings.paladin.special;
    if (fresh.some((e) => e.kind === "REVIVE")) return 1200;
    if (fresh.some((e) => e.kind === "WALL_BREAK")) return 750;
    if (fresh.some((e) => e.kind.startsWith("ASSIST_")))
      return 1200 + enemyPhaseDuration(previous, next);
  }
  const player = previous.players.find((p) => p.id === playerId);
  if (next.wheel?.kind === "attack") return 0;
  if (
    player &&
    action.type === "STOP_WHEEL" &&
    previous.wheel?.kind === "attack"
  ) {
    const hit = next.events.some(
      (event) =>
        event.kind === "ATTACK_D6" &&
        event.id.startsWith(`${next.id}:${next.revision}:`),
    );
    return (
      diceTimings.d20 +
      combatPresentation.rollResultMs +
      (hit
        ? animationTimings[player.classId][previous.wheel.ability] +
          combatPresentation.totalMs
        : 0) +
      enemyPhaseDuration(previous, next)
    );
  }
  if (player && action.type === "ROLL_MOVEMENT") return diceTimings.d6;
  if (player && action.type === "MOVE_STEP") return movementStepMs;
  const surprise =
    (action.type === "ATTACK" || action.type === "CAST_PALADIN") &&
    next.events.some(
      (event) =>
        event.kind === "ATTACK_D20" &&
        event.surprise &&
        event.id.startsWith(`${next.id}:${next.revision}:`) &&
        event.actorId === playerId,
    );
  if (player && (surprise || action.type === "ROLL_ATTACK_D6")) {
    const damageRoll = action.type === "ROLL_ATTACK_D6";
    const ability = damageRoll
      ? previous.pendingAttack?.ability
      : action.ability;
    // Un reflejo letal puede cerrar la ronda dentro de la misma revisión.
    return (
      (damageRoll ? diceTimings.d6 : diceTimings.d20) +
      combatPresentation.rollResultMs +
      animationTimings[player.classId][ability ?? "basic"] +
      combatPresentation.totalMs +
      enemyPhaseDuration(previous, next)
    );
  }
  if (player && action.type === "ATTACK")
    return diceTimings.d20 + combatPresentation.rollResultMs;
  if (player && action.type === "CAST_PALADIN")
    return action.ability === "special"
      ? animationTimings.paladin.special
      : diceTimings.d20 + combatPresentation.rollResultMs;
  return enemyPhaseDuration(previous, next);
}

function enemyPhaseDuration(previous: Game, next: Game) {
  const oldIds = new Set(previous.events.map((e) => e.id));
  const attacks = next.events.filter(
    (event) =>
      !oldIds.has(event.id) &&
      event.actorId &&
      event.targetId &&
      (event.kind === "ENEMY" ||
        event.kind === "MISS" ||
        event.kind === "COUNTER"),
  );
  const enemiesMoved = next.enemies.some((enemy) => {
    const old = previous.enemies.find((candidate) => candidate.id === enemy.id);
    return old && (old.x !== enemy.x || old.y !== enemy.y);
  });
  if (attacks.length)
    return (
      (enemiesMoved ? movementStepMs : 0) +
      attacks.reduce((total, event) => {
        if (event.kind === "COUNTER")
          return total + combatPresentation.counterMs;
        const enemy = previous.enemies.find(
          (item) => item.id === event.actorId,
        );
        const artId = enemy?.archetypeId ?? enemy?.id;
        const clip =
          artId && artId in actorRecipes.enemies
            ? animationTimings[artId as keyof typeof actorRecipes.enemies].basic
            : 1100;
        return total + clip + combatPresentation.totalMs;
      }, 0)
    );
  return enemiesMoved ? movementStepMs : 0;
}
