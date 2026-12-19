import type { Ability, Enemy, Game, Player } from "./index";
import { addEvent, damageEnemy, statusDamage } from "./combat";
import { applyEffect, expireEffects, findEffect } from "./status-effects";
import { clearPath, distance, ray, same } from "./targeting";

const pairs = {
  freeze: ["mage", "warrior"],
  root: ["druid", "archer"],
} as const;
type Primer = keyof typeof pairs;

function prepared(game: Game, enemy: Enemy, kind: Primer) {
  const effect = findEffect(enemy, kind);
  if (!game.dungeon || !effect) return;
  const [source, partner] = pairs[kind];
  const caster = game.players.find(
    (p) => p.id === effect.sourceId && p.classId === source,
  );
  const hero = game.players.find((p) => p.classId === partner && p.hp > 0);
  if (caster && hero) return { caster, hero };
}

// Si el aliado actuó antes que el lanzador, conserva la oportunidad hasta
// su siguiente turno. Nunca añade una segunda fase de inmovilización.
const primers: Primer[] = ["freeze", "root"];
export function expireEnemyEffects(game: Game, enemy: Enemy) {
  const pending = primers.flatMap((kind) => {
    const pair = prepared(game, enemy, kind);
    return pair && pair.hero.slot < pair.caster.slot
      ? [{ kind, sourceId: pair.caster.id }]
      : [];
  });
  expireEffects(enemy);
  for (const { kind, sourceId } of pending) applyEffect(enemy, kind, sourceId);
}

function consume(enemy: Enemy, kind: Primer) {
  if (!enemy.effects) return;
  enemy.effects = enemy.effects.filter((e) => e.kind !== kind);
  if (!enemy.effects.length) delete enemy.effects;
}

export function finishComboWindow(game: Game, player: Player) {
  if (!game.dungeon) return;
  for (const enemy of game.enemies) {
    for (const kind of primers) {
      const pair = prepared(game, enemy, kind);
      if (pair?.hero !== player || player.slot >= pair.caster.slot) continue;
      consume(enemy, kind);
      if (kind === "freeze") applyEffect(enemy, "frost", pair.caster.id);
    }
  }
}

// Capturar antes del primer golpe permite detonar el hielo o atravesar
// incluso cuando el daño principal elimina al objetivo y limpia sus estados.
export function preparedCombo(game: Game, player: Player, enemy: Enemy) {
  return primers.find((kind) => prepared(game, enemy, kind)?.hero === player);
}

export function strikeCombo(
  game: Game,
  player: Player,
  enemy: Enemy,
  kind: Primer,
  amount: number,
  direct: Enemy[],
) {
  const actorId = player.id,
    targetId = enemy.id;
  if (kind === "freeze") {
    consume(enemy, kind);
    addEvent(
      game,
      "COMBO_ICE",
      "Mago + Guerrero · Explosión de hielo",
      undefined,
      { actorId, targetId },
    );
    for (const other of game.enemies) {
      if (
        other === enemy ||
        !other.hp ||
        Math.max(Math.abs(other.x - enemy.x), Math.abs(other.y - enemy.y)) >
          1 ||
        !clearPath(game, enemy, other)
      )
        continue;
      statusDamage(
        game,
        other,
        "Explosión de hielo",
        damageEnemy(player, other, 6),
        actorId,
      );
    }
    return;
  }
  // La ulti ya perfora. Las casillas alcanzadas por la salva original
  // nunca reciben el daño de la flecha dos veces.
  const line = ray(game, player, enemy, distance(player, enemy) + 3);
  const index = line.findIndex((cell) => same(cell, enemy));
  if (index < 0) return;
  const path = line.slice(index + 1);
  addEvent(
    game,
    "COMBO_PIERCE",
    "Druida + Arquera · Flecha de zarzas",
    undefined,
    { actorId, targetId, ...(path.length ? { path } : {}) },
  );
  for (const cell of path) {
    const other = game.enemies.find(
      (e) => e.hp && same(cell, e) && !direct.includes(e),
    );
    if (!other) continue;
    const power = Math.max(
      1,
      Math.ceil(amount * 0.75) - (other.elite === "armored" ? 4 : 0),
    );
    statusDamage(
      game,
      other,
      "Flecha de zarzas",
      damageEnemy(player, other, power),
      actorId,
    );
  }
}

export function sacredMelody(game: Game, player: Player, ability: Ability) {
  if (!game.dungeon || player.classId !== "bard" || ability !== "special")
    return;
  const paladin = game.players.find((p) => p.classId === "paladin" && p.hp > 0);
  if (!paladin) return;
  for (const p of game.players) if (p.hp > 0) p.comboShield = 8;
  addEvent(
    game,
    "COMBO_MELODY",
    "Bardo + Paladín · Melodía sagrada",
    undefined,
    { actorId: player.id, targetId: paladin.id, amount: 8 },
  );
}
