import type { ClassId, Content, Game, Item, Player } from "./index";
import { progressView } from "./progression";

type Affix = "accuracy" | "dodge" | "agility";
type Bonus = {
  stat: Affix | "defense" | "resistance" | "physicalDamage" | "magicDamage";
  value: number;
};
export interface Gear {
  cursed?: true;
  rarity: "rare" | "epic" | "legendary";
  affix: { stat: Affix; value: number };
  set: { id: ClassId; name: string; two: Bonus; four: Bonus };
}

export function nextGearReward(player: Player, content: Content) {
  const level = (player.claimedGearLevel ?? 1) + 1;
  if (level > progressView(player, content).level) return;
  const item = content.items[content.levelGear[player.classId][level - 2]];
  if (
    !item?.gear ||
    item.gear.set.id !== player.classId ||
    !item.slot ||
    item.allowedClasses.length !== 1 ||
    item.allowedClasses[0] !== player.classId
  )
    return;
  const { name, gear, defense, resistance, physicalDamage, magicDamage } = item;
  return {
    level,
    name,
    gear,
    defense,
    resistance,
    physicalDamage,
    magicDamage,
  };
}

export function equipmentBonuses(game: Game, player: Player) {
  const total = {
    defense: 0,
    resistance: 0,
    physicalDamage: 0,
    magicDamage: 0,
    accuracy: 0,
    dodge: 0,
    agility: 0,
  };
  let pieces = 0;
  let curses = 0;
  if (game.dungeon?.bloodPact) {
    total.physicalDamage += 3;
    total.magicDamage += 3;
  }
  if (player.boon === "ward") {
    total.defense += 2;
    total.resistance += 2;
  }
  if (player.boon === "grace") total.dodge += 2;
  const power = player.boon === "fury" ? 4 : player.boon === "might" ? 2 : 0;
  total.physicalDamage += power;
  total.magicDamage += power;
  if (player.rune && player.rune === player.equipment.weapon) {
    total.physicalDamage += 2;
    total.magicDamage += 2;
  }
  if (player.rune && player.rune === player.equipment.chest) {
    total.defense += 2;
    total.resistance += 2;
  }
  if (player.tonic) {
    total.physicalDamage += 3;
    total.magicDamage += 3;
  }
  for (const id of Object.values(player.equipment)) {
    if (!id) continue;
    const item = game.items[id];
    total.defense += item.defense;
    total.resistance += item.resistance;
    total.physicalDamage += item.physicalDamage ?? 0;
    total.magicDamage += item.magicDamage ?? 0;
    if (!item.gear) continue;
    if (item.gear.cursed) curses++;
    const { affix, set } = item.gear;
    total[affix.stat] += affix.value;
    if (set.id !== player.classId) continue;
    pieces++;
    const bonus = pieces === 2 ? set.two : pieces === 4 ? set.four : null;
    if (bonus) total[bonus.stat] += bonus.value;
  }
  total.physicalDamage += 3 * curses;
  total.magicDamage += 3 * curses;
  total.defense = Math.max(-player.stats.defense, total.defense - 2 * curses);
  total.resistance = Math.max(
    -player.stats.resistance,
    total.resistance - 2 * curses,
  );
  return total;
}

export function legendaryPower(game: Game, player: Player) {
  const id = player.equipment.weapon;
  const gear = id && game.items[id].gear;
  return gear && gear.rarity === "legendary" ? gear.affix.stat : undefined;
}

export function completeSet(game: Game, player: Player) {
  const ids = Object.values(player.equipment);
  return (
    ids.length === 6 &&
    ids.every((id) => id && game.items[id].gear?.set.id === player.classId)
  );
}

export function equipmentDamage(game: Game, player: Player) {
  const bonus = equipmentBonuses(game, player);
  return player.stats.damageType === "magic"
    ? bonus.magicDamage
    : bonus.physicalDamage;
}

function sameBonus(a: Bonus, b: Bonus) {
  return a.stat === b.stat && a.value === b.value;
}

// Los objetos comunes de partidas anteriores conservan sus atributos originales.
export function matchesDefinition(
  item: Item,
  definition: Content["items"][string],
) {
  if (item.slot !== definition.slot) return false;
  const a = item.gear,
    b = definition.gear;
  if (!a || !b) return a === b;
  return (
    item.name === definition.name &&
    item.defense === definition.defense &&
    item.resistance === definition.resistance &&
    item.physicalDamage === definition.physicalDamage &&
    item.magicDamage === definition.magicDamage &&
    item.heal === definition.heal &&
    item.restoreResource === definition.restoreResource &&
    (a.cursed
      ? item.id.startsWith((item.originId ?? item.ownerId) + ":treasure:") &&
        a.rarity === "legendary"
      : a.rarity === b.rarity) &&
    sameBonus(a.affix, b.affix) &&
    a.set.id === b.set.id &&
    a.set.name === b.set.name &&
    sameBonus(a.set.two, b.set.two) &&
    sameBonus(a.set.four, b.set.four)
  );
}
