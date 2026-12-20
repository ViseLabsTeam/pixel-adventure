import type { Ability, Enemy, Game, Player } from "./index";
import { applyEffect, findEffect } from "./status-effects";
import { spentSteps } from "./movement";
import { passiveTarget } from "./support";
import { onBoard } from "./sanctuary";

function adjacent(a: Player, b: Player) {
  return (
    !a.crossed &&
    !b.crossed &&
    a.hp > 0 &&
    b.hp > 0 &&
    Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1
  );
}

export function guardFor(
  game: Game,
  target: Player,
  amount: number,
  cap: number,
) {
  const guard = game.players.find(
    (p) => p.classId === "paladin" && adjacent(p, target),
  );
  if (!guard) return;
  const share = Math.min(guard.hp, Math.round(amount * 0.3));
  if (!share) return;
  if (guard.guardRound !== game.round) {
    guard.guardRound = game.round;
    guard.resource = Math.min(cap, guard.resource + 25);
  }
  return { guard, share };
}

export function focused(game: Game, player: Player) {
  return (
    player.classId === "archer" &&
    player.hp > 0 &&
    game.status === "ACTIVE" &&
    (game.activePlayerId === player.id || game.plan?.step === "attack") &&
    (game.plan
      ? !game.plan.moves.some((m) => m.playerId === player.id && m.moved)
      : spentSteps(game) === 0)
  );
}

function rage(player: Player) {
  const max = player.stats.maxHp;
  return player.hp > 0 ? 5 * Math.floor((10 * (max - player.hp)) / max) : 0;
}

export function reactionFor(enemy: Enemy, ability: Ability) {
  const cold = findEffect(enemy, "freeze") || findEffect(enemy, "frost");
  const hot = findEffect(enemy, "burn") || findEffect(enemy, "blaze");
  if (ability === "special" && hot) return "Choque térmico";
  if (ability === "ultimate" && cold) return "Superconducción";
  if (ability !== "basic") return;
  if (cold) return "Choque térmico";
  if (hot) return "Combustión";
  if ((enemy.archetypeId ?? enemy.id) === "snake") return "Explosión tóxica";
}

type Reaction = NonNullable<ReturnType<typeof reactionFor>>;

export function passiveState(game: Game, player: Player, resourceCap = 300) {
  const kind = player.classId;
  switch (kind) {
    case "paladin":
      return {
        kind,
        allyIds: game.players
          .filter((p) => adjacent(p, player))
          .map((p) => p.id),
        faithUsed: player.guardRound === game.round,
      };
    case "warrior":
      return { kind, damagePercent: rage(player) };
    case "archer":
      return { kind, focused: focused(game, player) };
    case "necromancer":
      return {
        kind,
        spirits: game.enemies.filter(
          (e) => e.bound?.sourceId === player.id && e.bound.rounds > 0,
        ).length,
      };
    case "druid":
    case "bard":
      return {
        kind,
        targetId: onBoard(player)
          ? (passiveTarget(game, player, resourceCap)?.id ?? null)
          : null,
      };
    case "mage": {
      const reactions: {
        targetId: string;
        ability: Ability;
        name: Reaction;
      }[] = [];
      for (const enemy of game.enemies) {
        if (
          player.hp <= 0 ||
          enemy.hp <= 0 ||
          Math.abs(player.x - enemy.x) + Math.abs(player.y - enemy.y) > 6
        )
          continue;
        for (const ability of ["basic", "special", "ultimate"] as const) {
          const name = reactionFor(enemy, ability);
          if (name) reactions.push({ targetId: enemy.id, ability, name });
        }
      }
      return { kind, reactions };
    }
  }
}

export function passivePower(game: Game, player: Player, reaction?: Reaction) {
  if (player.classId === "warrior") return (100 + rage(player)) / 100;
  if (focused(game, player)) return 1.2;
  return reaction === "Choque térmico" ? 1.5 : 1;
}

// Se resuelve después de aplicar el estado del golpe, sin tiradas adicionales.
export function react(enemy: Enemy, reaction: Reaction, sourceId: string) {
  if (!enemy.hp || reaction === "Explosión tóxica") return;
  const remove =
    reaction === "Combustión"
      ? ["burn"]
      : reaction === "Superconducción"
        ? ["freeze", "frost"]
        : ["freeze", "frost", "burn", "blaze"];
  enemy.effects = enemy.effects?.filter((e) => !remove.includes(e.kind));
  if (!enemy.effects?.length) delete enemy.effects;
  if (reaction === "Combustión") applyEffect(enemy, "blaze", sourceId);
  if (reaction === "Superconducción") {
    const stun = findEffect(enemy, "stun");
    if (stun) stun.remaining = 2;
  }
}
