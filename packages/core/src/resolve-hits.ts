import type { Game, Enemy, Player, Content, Ability } from "./index";
import {
  addEvent,
  damage,
  damageEnemy,
  statusDamage,
  isCritical,
} from "./combat";
import { passivePower, reactionFor, react } from "./passives";
import {
  armor,
  applyEffect,
  attackEffects,
  markedDamage,
} from "./status-effects";
import { clearPath } from "./targeting";
import { talentBonus } from "./progression";
import { equipmentDamage } from "./gear";

type Pending = NonNullable<Game["pendingAttack"]>;

function damageScale(content: Content, ability: Ability) {
  if (ability === "special") return content.resource.specialMultiplier;
  if (ability === "ultimate") return content.resource.ultimateMultiplier;
  return 1;
}

function nearby(game: Game, center: Enemy) {
  return game.enemies.filter(
    (other) =>
      other.hp > 0 &&
      Math.max(Math.abs(other.x - center.x), Math.abs(other.y - center.y)) ===
        1 &&
      clearPath(game, center, other),
  );
}

function strike(
  game: Game,
  content: Content,
  player: Player,
  enemy: Enemy,
  pending: Pending,
  d6: number,
  index: number,
) {
  const { ability, d20 } = pending;
  const mage = player.classId === "mage";
  const reaction = mage ? reactionFor(enemy, ability) : undefined;
  const power =
    passivePower(game, player, reaction) *
    (player.stats.damageMultiplier ?? 1) *
    damageScale(content, ability) *
    (mage && ability === "ultimate" ? 0.85 ** index : 1);
  const defense =
    player.stats.damageType === "magic"
      ? enemy.resistance
      : player.classId === "archer" && ability === "ultimate"
        ? Math.floor(armor(enemy) / 2)
        : armor(enemy);
  const flat =
    equipmentDamage(game, player) +
    talentBonus(player, content, ability) +
    (reaction ? talentBonus(player, content, "reaction") : 0) +
    (ability === "ultimate" && index > 0
      ? index * talentBonus(player, content, "jump") +
        talentBonus(player, content, "secondary")
      : 0);
  const amount = markedDamage(
    enemy,
    damage(d20, d6, defense - flat, false, power),
  );
  // Las tres flechas comparten tirada y defensa. Distribuir el resto evita
  // perder daño por redondeo o contar tres veces una baja o una marca.
  const hits =
    player.classId === "archer" && ability === "special"
      ? [2, 1, 0].map((rest) => Math.floor((amount + rest) / 3))
      : undefined;
  if (amount > 0) {
    for (const part of hits ?? [amount]) damageEnemy(player, enemy, part);
    const effect = attackEffects[player.classId][ability];
    if (effect && enemy.hp > 0 && reaction !== "Choque térmico") {
      const name = applyEffect(enemy, effect, player.id);
      if (name)
        addEvent(
          game,
          "STATUS_APPLIED",
          `${enemy.name} recibe el efecto «${name}».`,
          undefined,
          { targetId: enemy.id },
        );
    }
    if (reaction) react(enemy, reaction, player.id);
    if (mage && ability === "special") {
      for (const other of nearby(game, enemy)) {
        applyEffect(other, "slow", player.id);
        addEvent(
          game,
          "STATUS_APPLIED",
          `${other.name} pierde un paso por el hielo.`,
          undefined,
          { targetId: other.id },
        );
      }
    }
  }
  return { enemy, amount, hits, reaction: amount > 0 ? reaction : undefined };
}

export function resolveHits(
  game: Game,
  content: Content,
  player: Player,
  targets: Enemy[],
  pending: Pending,
  d6: number,
) {
  const { ability, path, d20, targetId } = pending;
  const actorId = player.id;
  const results = targets.map((enemy, index) =>
    strike(game, content, player, enemy, pending, d6, index),
  );
  if (path && player.classId === "warrior" && ability === "ultimate") {
    game.fissure = { cells: path, remaining: 2, sourceId: actorId };
  }
  const total = results.reduce((sum, r) => sum + r.amount, 0);
  const critical = isCritical(d6, total);
  addEvent(
    game,
    "ATTACK_D6",
    `${critical ? "¡Crítico! " : ""}${player.name} tira D6: ${d6}. Daño final: ${total}.`,
    [d6],
    {
      actorId,
      targetId,
      ability,
      amount: total,
      ...(critical && { outcome: "critical" }),
    },
  );
  for (const { enemy, amount, hits, reaction } of results) {
    const detail = { actorId, targetId: enemy.id, ability };
    const criticalHit = isCritical(d6, amount);
    if (reaction) addEvent(game, "REACTION", reaction, undefined, detail);
    addEvent(
      game,
      "ATTACK",
      `${criticalHit ? "¡Crítico! " : ""}${player.name} causa ${amount} de daño a ${enemy.name}.`,
      [d20, d6],
      {
        ...detail,
        amount,
        ...(criticalHit && { outcome: "critical" }),
        ...(hits && { hits }),
        ...(path && enemy.id === targetId && { path }),
      },
    );
    if (reaction === "Explosión tóxica") {
      for (const other of nearby(game, enemy))
        statusDamage(game, other, reaction, damageEnemy(player, other, 4));
    }
  }
}
