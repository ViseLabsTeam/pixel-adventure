import type { Event, Game, Enemy, Player } from "./index";
import { recordImpact, type Impact } from "./lab-damage";
import { armor, markedDamage } from "./status-effects";
import { strikePower } from "./tactical-balance";
import { clearPath, distance } from "./targeting";

type Defender = { dodge: number; agility: number };
export const evasion = (defender: Defender) =>
  (7 * defender.dodge + 3 * defender.agility) / 10;

// La escolta protege de golpes y contraataques, no de daño periódico.
export function royalProtection(game: Game, enemy: Enemy) {
  if (game.stage !== 1 || game.dungeon?.room !== 3 || enemy.id !== "final-boss")
    return 0;
  return (
    2 *
    game.enemies.filter((e) => e.hp > 0 && e.archetypeId === "goblin").length
  );
}

// La esquiva distingue fallos según el margen del mismo D100 de impacto.
export function dodged(roll: number, chance: number, defender: Defender) {
  // Un 100 siempre es un fallo del atacante, incluso contra evasión alta.
  return (
    roll < 100 &&
    roll > chance &&
    roll <= chance + Math.round(3 * evasion(defender))
  );
}

// El seis ya incluye el multiplicador máximo del D6.
export function isCritical(d6: number, amount: number) {
  return d6 === 6 && amount > 0;
}

export function canCounterattack(
  game: Game,
  hero: Player,
  enemy: Enemy,
  counters: ReadonlySet<string>,
) {
  return (
    !counters.has(hero.id) &&
    distance(hero, enemy) <= hero.stats.range &&
    clearPath(game, hero, enemy)
  );
}

export function counterattack(
  game: Game,
  hero: Player,
  enemy: Enemy,
  counters: Set<string>,
  bonus: number,
) {
  if (!canCounterattack(game, hero, enemy, counters)) return;
  counters.add(hero.id);
  const defense =
    hero.stats.damageType === "magic" ? enemy.resistance : armor(enemy);
  const guard = defense + royalProtection(game, enemy);
  const power = strikePower(game, hero);
  const raw = damage(8, 1, guard - bonus, false, power);
  const amount = markedDamage(enemy, raw);
  const lost = damageEnemy(hero, enemy, amount, game, {
    kind: "Contraataque",
    defense: guard,
    flat: bonus,
    power,
    note: amount > raw ? "Base fija 8 · Marca ×1,25" : "Base fija 8",
  });
  reflectCrystal(game, hero, enemy, lost);
  addEvent(
    game,
    "COUNTER",
    `${hero.name} contraataca a ${enemy.name} y causa ${amount} de daño.`,
    undefined,
    { actorId: hero.id, targetId: enemy.id, ability: "basic", amount },
  );
}

export function damage(
  base: number,
  bonus: number,
  defense: number,
  stealth = false,
  power = 1,
) {
  return Math.max(
    0,
    Math.floor(
      base * power * (stealth ? 1.5 : 1 + Math.floor((bonus - 1) / 2) * 0.25),
    ) - defense,
  );
}
export function addEvent(
  game: Game,
  kind: string,
  text: string,
  dice?: number[],
  detail?: Pick<
    Event,
    | "actorId"
    | "targetId"
    | "itemId"
    | "ability"
    | "amount"
    | "source"
    | "hits"
    | "path"
    | "outcome"
    | "surprise"
  >,
) {
  game.events.push({
    id: `${game.id}:${game.revision + 1}:${game.events.length}:${kind}`,
    kind,
    text,
    ...(dice ? { dice } : {}),
    ...detail,
  });
}
export function damagePlayer(
  player: Player,
  amount: number,
  game?: Game,
  detail?: Impact,
) {
  const incoming = amount;
  if (player.comboShield) {
    const absorbed = Math.min(player.comboShield, amount);
    amount -= absorbed;
    player.comboShield -= absorbed;
    if (!player.comboShield) delete player.comboShield;
  }
  const lostHp = Math.min(player.hp, amount);
  player.hp -= lostHp;
  if (game?.labDamage && detail)
    recordImpact(game, player, lostHp, incoming, detail, incoming - amount);
  if (player.battleStats) player.battleStats.damageTaken += lostHp;
  if (!player.hp) {
    delete player.effects;
    delete player.consecratedBuff;
  }
  return lostHp;
}
export function reflectCrystal(
  game: Game,
  player: Player,
  enemy: Enemy,
  lost: number,
) {
  if (
    enemy.archetypeId === "crystal-guardian" &&
    player.stats.damageType === "magic" &&
    lost > 0 &&
    player.hp > 0
  )
    statusDamage(
      game,
      player,
      "Reflejo de cristal",
      damagePlayer(player, Math.ceil(lost / 4), game, {
        actorId: enemy.id,
        kind: "Reflejo de cristal",
      }),
      enemy.id,
    );
}
export function damageEnemy(
  player: Player | undefined,
  enemy: Enemy,
  amount: number,
  game?: Game,
  detail?: Impact,
) {
  const lostHp = Math.min(enemy.hp, amount);
  enemy.hp -= lostHp;
  if (game?.labDamage && detail)
    recordImpact(game, enemy, lostHp, amount, {
      actorId: player?.id,
      ...detail,
    });
  if (!enemy.hp) delete enemy.effects;
  if (player) {
    if (player.battleStats) player.battleStats.damageDealt += lostHp;
    if (lostHp > 0 && enemy.hp === 0 && !enemy.revived) {
      if (player.battleStats) player.battleStats.kills++;
      if (game && player.hp > 0 && player.charm?.kind === "chalice") {
        const heal = Math.min(3, player.stats.maxHp - player.hp);
        if (heal > 0) {
          player.hp += heal;
          addEvent(
            game,
            "HEAL",
            player.name + " · Cáliz de sangre +" + heal + " PV.",
            undefined,
            { actorId: player.id, targetId: player.id, amount: heal },
          );
        }
      }
    }
  }
  return lostHp;
}
export function statusDamage(
  game: Game,
  target: Player | Enemy,
  name: string,
  amount: number,
  actorId?: string,
) {
  addEvent(
    game,
    "STATUS_DAMAGE",
    `${name} causa ${amount} de daño a ${target.name}.`,
    undefined,
    { targetId: target.id, amount, ...(actorId && { actorId }) },
  );
}
