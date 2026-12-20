import type { Game, Enemy, Player, Content, Ability } from "./index";
import { recordImpact } from "./lab-damage";
import {
  addEvent,
  damage,
  damageEnemy,
  reflectCrystal,
  statusDamage,
  isCritical,
} from "./combat";
import { passivePower, reactionFor, react } from "./passives";
import { strikePower } from "./tactical-balance";
import {
  armor,
  applyEffect,
  attackEffects,
  markedDamage,
} from "./status-effects";
import { clearPath } from "./targeting";
import { talentBonus } from "./progression";
import { completeSet, equipmentDamage, legendaryPower } from "./gear";
import { supportOnHit } from "./support";
import { preparedCombo, sacredMelody, strikeCombo } from "./combos";
import { tacticalDamage } from "./dungeon-tactics";
import { bindSpirits } from "./necromancy";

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
  d6: number | null,
  index: number,
  chance?: number,
) {
  const { ability, d20 } = pending;
  const mage = player.classId === "mage";
  const reaction = mage ? reactionFor(enemy, ability) : undefined;
  const power =
    passivePower(game, player, reaction) *
    strikePower(game, player) *
    damageScale(content, ability) *
    (mage && ability === "ultimate" ? 0.85 ** index : 1);
  const defense =
    player.stats.damageType === "magic"
      ? enemy.resistance
      : player.classId === "archer" && ability === "ultimate"
        ? Math.floor(armor(enemy) / 2)
        : armor(enemy);
  const flat =
    (legendaryPower(game, player) === "accuracy" && enemy.hp * 2 > enemy.maxHp
      ? 4
      : 0) +
    tacticalDamage(game, player, enemy, ability) +
    equipmentDamage(game, player) +
    talentBonus(player, content, ability) +
    (reaction ? talentBonus(player, content, "reaction") : 0) +
    (ability === "ultimate" && index > 0
      ? index * talentBonus(player, content, "jump") +
        talentBonus(player, content, "secondary")
      : 0);
  const raw = damage(d20, d6 ?? 1, defense - flat, d6 === null, power);
  const amount = markedDamage(enemy, raw);
  // Las tres flechas comparten tirada y defensa. Distribuir el resto evita
  // perder daño por redondeo o contar tres veces una baja o una marca.
  const hits =
    player.classId === "archer" && ability === "special"
      ? [2, 1, 0].map((rest) => Math.floor((amount + rest) / 3))
      : undefined;
  let lost = 0;
  if (amount > 0)
    for (const part of hits ?? [amount])
      lost += damageEnemy(player, enemy, part, game);
  if (game.labDamage) {
    const note = [
      reaction && amount > 0 && reaction,
      amount > raw && "Marca ×1,25",
      hits && "Flechas " + hits.join(" + "),
    ]
      .filter(Boolean)
      .join(" · ");
    recordImpact(game, enemy, lost, amount, {
      actorId: player.id,
      kind:
        player.stats.damageType === "magic" ? "Golpe mágico" : "Golpe físico",
      ability,
      d20,
      defense,
      flat,
      power,
      critical: d6 === null ? amount > 0 : isCritical(d6, amount),
      ...(d6 !== null && { d6 }),
      ...(chance !== undefined && { chance }),
      ...(note && { note }),
    });
  }
  if (amount > 0) {
    reflectCrystal(game, player, enemy, lost);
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
  d6: number | null,
  paired = false,
  chance?: number,
) {
  const { ability, path, d20, targetId } = pending;
  const actorId = player.id;
  const combos = targets.map((enemy) =>
    preparedCombo(game, player, enemy, ability),
  );
  const results = targets.map((enemy, index) =>
    strike(game, content, player, enemy, pending, d6, index, chance),
  );
  if (path && player.classId === "warrior" && ability === "ultimate") {
    game.fissure = { cells: path, remaining: 2, sourceId: actorId };
  }
  const total = results.reduce((sum, r) => sum + r.amount, 0);
  const surprise = d6 === null;
  const critical = surprise ? total > 0 : isCritical(d6, total);
  addEvent(
    game,
    surprise ? "ATTACK_D20" : "ATTACK_D6",
    surprise
      ? `¡Sorpresa! ${player.name} tira D20: ${d20}. Daño ×1,50 sin D6. Total: ${total}.`
      : `${critical ? "¡Crítico! " : ""}${player.name} tira ${paired ? "D20: " + d20 + " y " : ""}D6: ${d6}. Daño final: ${total}.`,
    paired && d6 !== null ? [d20, d6] : [d6 ?? d20],
    {
      actorId,
      targetId,
      ability,
      amount: total,
      ...(surprise && { surprise: true as const }),
      ...(critical && { outcome: "critical" }),
    },
  );
  for (const { enemy, amount, hits, reaction } of results) {
    const detail = { actorId, targetId: enemy.id, ability };
    const criticalHit = surprise ? amount > 0 : isCritical(d6, amount);
    if (reaction) addEvent(game, "REACTION", reaction, undefined, detail);
    addEvent(
      game,
      "ATTACK",
      `${surprise ? "¡Sorpresa! " : criticalHit ? "¡Crítico! " : ""}${player.name} causa ${amount} de daño a ${enemy.name}.`,
      surprise ? [d20] : [d20, d6],
      {
        ...detail,
        ...(surprise && { surprise: true as const }),
        amount,
        ...(criticalHit && { outcome: "critical" }),
        ...(hits && { hits }),
        ...(path && enemy.id === targetId && { path }),
      },
    );
    if (reaction === "Explosión tóxica") {
      for (const other of nearby(game, enemy))
        statusDamage(
          game,
          other,
          reaction,
          damageEnemy(player, other, 4, game, { kind: reaction }),
        );
    }
  }
  for (const [i, combo] of combos.entries()) {
    if (combo && results[i].amount > 0) {
      strikeCombo(game, player, targets[i], combo, results[i].amount, targets);
      break;
    }
  }
  if (total > 0) {
    bindSpirits(game, player, targets[0], ability);
    supportOnHit(game, content, player, ability);
    sacredMelody(game, player, ability);
    if (player.hp > 0) triggerRelics(game, content, player, ability);
  }
}

// Una vez por acción, incluso con varias flechas o blancos.
function triggerRelics(
  game: Game,
  content: Content,
  player: Player,
  ability: Ability,
) {
  const power = legendaryPower(game, player);
  const actorId = player.id;
  if (power === "dodge" && player.hp < player.stats.maxHp) {
    const amount = Math.min(4, player.stats.maxHp - player.hp);
    player.hp += amount;
    addEvent(
      game,
      "HEAL",
      player.name + " recupera " + amount + " PV con Sed de luna.",
      undefined,
      {
        actorId,
        targetId: actorId,
        amount,
      },
    );
  }
  const fullSet = ability === "ultimate" && completeSet(game, player);
  if (!fullSet && !(ability === "special" && power === "agility")) return;
  const amount = Math.min(50, content.resource.max - player.resource);
  if (amount <= 0) return;
  player.resource += amount;
  addEvent(
    game,
    "RESOURCE",
    player.name +
      " recupera " +
      amount +
      " de recurso con " +
      (fullSet ? "el conjunto completo." : "Eco veloz."),
    undefined,
    {
      actorId,
      targetId: actorId,
      amount,
    },
  );
}
