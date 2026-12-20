import type { Ability, ClassId, Content, Game, Player, Stats } from "./index";
import { addEvent } from "./combat";
import { requireRule } from "./rule-error";

type Attribute = "maxHp" | "resistance" | "defense" | "dodge";
type Effect =
  | Attribute
  | Ability
  | "support"
  | "reaction"
  | "counter"
  | "wardHealing"
  | "spirit"
  | "tithe"
  | "fissure"
  | "jump"
  | "secondary";
type Talent = {
  id: string;
  name: string;
  effect: Effect;
  value: number;
  condition?: "healthy" | "wounded" | "protected" | "always";
};
type Branch = { nodes: readonly Talent[] };
export interface Progression {
  levelThresholds: readonly number[];
  levels: Record<ClassId, readonly Stats[]>;
  talentTrees: Record<ClassId, readonly Branch[]>;
  rewards: { enemy: number; sentinel: number; boss: number; pillar: number };
}

export function progressView(player: Player, content: Content) {
  const { xp, talents } = player.progress ?? { xp: 0, talents: [] };
  const level = content.progression.levelThresholds.filter(
    (min) => xp >= min,
  ).length;
  return {
    xp,
    talents: [...talents],
    level,
    points: level - 1 - talents.length,
  };
}

function findTalent(player: Player, content: Content, id: string) {
  for (const branch of content.progression.talentTrees[player.classId]) {
    const index = branch.nodes.findIndex((node) => node.id === id);
    if (index >= 0)
      return {
        node: branch.nodes[index],
        required: branch.nodes[index - 1]?.id,
      };
  }
}

export function validProgress(player: Player, content: Content) {
  const { xp, points, talents } = progressView(player, content);
  if (
    !Number.isInteger(xp) ||
    xp < 0 ||
    xp > content.progression.levelThresholds.at(-1)! ||
    points < 0
  )
    return false;
  const learned = new Set<string>();
  for (const id of talents) {
    const choice = findTalent(player, content, id);
    if (
      !choice ||
      learned.has(id) ||
      (choice.required && !learned.has(choice.required))
    )
      return false;
    learned.add(id);
  }
  return true;
}

// Una especialización usa los PV o la protección al resolver el efecto.
// No se copian bonos al guardado ni se vuelven a sumar al recargar.
function active(player: Player, condition: Talent["condition"]) {
  switch (condition) {
    case "healthy":
      return player.hp * 2 > player.stats.maxHp;
    case "wounded":
      return player.hp > 0 && player.hp * 2 <= player.stats.maxHp;
    case "protected":
      return !!player.consecratedBuff;
    default:
      return true;
  }
}

export function talentBonus(player: Player, content: Content, effect: Effect) {
  let total = 0;
  for (const id of player.progress?.talents ?? []) {
    const node = findTalent(player, content, id)?.node;
    if (node?.effect === effect && active(player, node.condition))
      total += node.value;
  }
  return total;
}

function increaseHp(player: Player, value: number) {
  player.stats.maxHp += value;
  if (player.hp > 0) player.hp += value;
}

export function learnTalent(
  game: Game,
  player: Player,
  content: Content,
  id: string,
) {
  const choice = findTalent(player, content, id);
  requireRule(choice, "INVALID_TALENT", "Ese talento no pertenece a tu clase.");
  const { talents, points, xp } = progressView(player, content);
  requireRule(
    !talents.includes(id),
    "TALENT_LEARNED",
    "Ya aprendiste ese talento.",
  );
  requireRule(
    !choice.required || talents.includes(choice.required),
    "TALENT_LOCKED",
    "Primero aprendé el talento anterior de esta rama.",
  );
  requireRule(
    points > 0,
    "NO_TALENT_POINTS",
    "No te quedan puntos de talento.",
  );
  const { effect, value, name } = choice.node;
  if (effect === "maxHp") increaseHp(player, value);
  if (effect === "defense" || effect === "resistance" || effect === "dodge")
    player.stats[effect] = Math.min(10, player.stats[effect] + value);
  player.progress = { xp, talents: [...talents, id] };
  addEvent(
    game,
    "TALENT_LEARNED",
    `${player.name} aprendió ${name}.`,
    undefined,
    { actorId: player.id },
  );
}

// Aplicar sólo los incrementos conserva las estadísticas previas de la campaña
// y los talentos ya aprendidos. El equipo se incorpora en effectiveStats.
function grow(player: Player, before: Stats, after: Stats) {
  increaseHp(player, after.maxHp - before.maxHp);
  for (const key of [
    "accuracy",
    "agility",
    "dodge",
    "defense",
    "resistance",
    "physicalDamage",
    "magicDamage",
  ] as const) {
    const gain = (after[key] ?? 0) - (before[key] ?? 0);
    if (gain > 0 || player.stats[key] === undefined)
      player.stats[key] = Math.min(
        10,
        (player.stats[key] ?? before[key] ?? 0) + gain,
      );
  }
  const current = player.stats.damageMultiplier ?? 1;
  player.stats.damageMultiplier =
    current === (before.damageMultiplier ?? 1)
      ? after.damageMultiplier
      : current *
        ((after.damageMultiplier ?? 1) / (before.damageMultiplier ?? 1));
}

export function awardProgress(previous: Game, game: Game, content: Content) {
  const { levels, levelThresholds, rewards } = content.progression;
  const cap = levelThresholds.at(-1)!;
  if (game.players.every((p) => p.progress?.xp === cap)) return;
  // Sólo cuentan las transiciones de esta revisión, incluso con varios
  // impactos, daño periódico, fisuras, reacciones o contraataques.
  const alive = new Set(
    previous.enemies.filter((e) => e.hp > 0).map((e) => e.id),
  );
  let reward = 0;
  for (const enemy of game.enemies) {
    if (enemy.hp > 0 || !alive.delete(enemy.id)) continue;
    const kind = enemy.archetypeId ?? enemy.id;
    reward +=
      kind === "final-boss" ||
      kind === "selene" ||
      enemy.id === content.finalBoss?.id
        ? rewards.boss
        : kind === "sentinel"
          ? rewards.sentinel
          : rewards.enemy;
  }
  if (
    game.interactables.some(
      (item) =>
        item.kind === "pillar" &&
        item.used &&
        previous.interactables.some((old) => old.id === item.id && !old.used),
    )
  )
    reward += rewards.pillar;
  if (game.dungeon) {
    if (
      game.status !== "ACTIVE" ||
      game.dungeon.treasure ||
      game.enemies.some((e) => e.hp > 0)
    )
      return;
    const prior = progressView(game.players[0], content);
    reward = (levelThresholds[prior.level] ?? cap) - prior.xp;
  }
  if (!reward) return;
  addEvent(game, "XP_GAINED", `El grupo gana ${reward} XP.`, undefined, {
    amount: reward,
  });
  for (const hero of game.players) {
    const old = progressView(hero, content);
    if (old.xp === cap) continue;
    hero.progress = {
      xp: Math.min(cap, old.xp + reward),
      talents: old.talents,
    };
    const { level } = progressView(hero, content);
    if (level === old.level) continue;
    const curve = levels[hero.classId];
    grow(hero, curve[old.level - 1], curve[level - 1]);
    const points = level - old.level;
    addEvent(
      game,
      "LEVEL_UP",
      `${hero.name} alcanzó el nivel ${level}. +${points} ${points === 1 ? "punto" : "puntos"} de talento.`,
      undefined,
      { actorId: hero.id, amount: level },
    );
  }
}
