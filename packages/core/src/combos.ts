import type { Ability, Enemy, Game, Player } from "./index";
import { addEvent, damageEnemy, statusDamage } from "./combat";
import { applyEffect, expireEffects, findEffect } from "./status-effects";
import { clearPath, distance, ray, same } from "./targeting";

const pairs = {
  freeze: ["mage", "warrior"],
  root: ["druid", "archer"],
  burn: ["warrior", "bard"],
  mark: ["archer", "paladin"],
  sunder: ["warrior", "necromancer"],
  bleed: ["archer", "druid"],
} as const;
type Primer = keyof typeof pairs;

export function hasComboPair(game: Game): boolean {
  const party = new Set(game.players.map((p) => p.classId));
  return (
    (party.has("bard") && party.has("paladin")) ||
    Object.values(pairs).some(([a, b]) => party.has(a) && party.has(b))
  );
}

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
const immobilizers = ["freeze", "root"] as const;
export function expireEnemyEffects(game: Game, enemy: Enemy) {
  const pending = immobilizers.flatMap((kind) => {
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
    for (const kind of immobilizers) {
      const pair = prepared(game, enemy, kind);
      if (pair?.hero !== player || player.slot >= pair.caster.slot) continue;
      consume(enemy, kind);
      if (kind === "freeze") applyEffect(enemy, "frost", pair.caster.id);
    }
  }
}

// Capturar antes del primer golpe permite detonar el hielo o atravesar
// incluso cuando el daño principal elimina al objetivo y limpia sus estados.
export function preparedCombo(
  game: Game,
  player: Player,
  enemy: Enemy,
  ability: Ability,
) {
  // Estos estados ya duran dos activaciones. El especial del
  // Bardo se reserva para Melodía sagrada, incluso si hay fuego en juego.
  if (game.plan?.front && ability !== "special") {
    if (prepared(game, enemy, "burn")?.hero === player) return "burn";
    if (prepared(game, enemy, "mark")?.hero === player) return "mark";
    if (prepared(game, enemy, "sunder")?.hero === player) return "sunder";
    if (prepared(game, enemy, "bleed")?.hero === player) return "bleed";
  }
  return immobilizers.find(
    (kind) => prepared(game, enemy, kind)?.hero === player,
  );
}

function detonate(
  game: Game,
  player: Player,
  enemy: Enemy,
  kind: "burn" | "mark",
) {
  const fire = kind === "burn";
  const name = fire ? "Acorde de brasas" : "Juicio celeste";
  const duo = fire ? "Guerrero + Bardo" : "Arquera + Paladín";
  consume(enemy, kind);
  addEvent(
    game,
    fire ? "COMBO_EMBERS" : "COMBO_JUDGMENT",
    duo + " · " + name,
    undefined,
    { actorId: player.id, targetId: enemy.id },
  );
  function hit(target: Enemy, power: number) {
    const lost = damageEnemy(player, target, power, game, { kind: name });
    statusDamage(game, target, name, lost, player.id);
  }
  if (enemy.hp) hit(enemy, fire ? 6 : 5);
  // El impacto inicial puede haber matado al portador. La descarga parte
  // de su casilla y, a igual distancia, respeta el orden de la formación.
  const others = game.enemies.filter(
    (other) =>
      other !== enemy &&
      other.hp > 0 &&
      distance(enemy, other) <= (fire ? 1 : 2) &&
      clearPath(game, enemy, other),
  );
  if (fire) {
    for (const other of others) hit(other, 3);
  } else if (others.length) {
    const [nearest] = others.sort(
      (a, b) => distance(enemy, a) - distance(enemy, b),
    );
    hit(nearest, 4);
  }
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
  if (kind === "burn" || kind === "mark") {
    detonate(game, player, enemy, kind);
    return;
  }
  if (kind === "sunder" || kind === "bleed") {
    if (!enemy.hp) return;
    // En partidas antiguas puede haber dos Arqueras. Solo se cura la
    // viajera que aplicó el sangrado que estamos consumiendo.
    const sourceId = findEffect(enemy, kind)?.sourceId;
    consume(enemy, kind);
    const bloom = kind === "bleed";
    const name = bloom ? "Flor de sangre" : "Fractura espectral";
    const duo = bloom ? "Arquera + Druida" : "Guerrero + Nigromante";
    addEvent(
      game,
      bloom ? "COMBO_BLOOM" : "COMBO_SHATTER",
      duo + " · " + name,
      undefined,
      { actorId, targetId },
    );
    const lost = damageEnemy(player, enemy, bloom ? 5 : 9, game, {
      kind: name,
    });
    statusDamage(game, enemy, name, lost, actorId);
    if (bloom) {
      const archer = game.players.find(
        (p) => p.id === sourceId && p.hp > 0 && !p.crossed,
      );
      if (!archer) return;
      const amount = Math.min(lost, archer.stats.maxHp - archer.hp);
      if (!amount) return;
      archer.hp += amount;
      addEvent(
        game,
        "HEAL",
        name + " restaura " + amount + " PV a " + archer.name + ".",
        undefined,
        { actorId, targetId: archer.id, amount },
      );
    }
    return;
  }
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
        damageEnemy(player, other, 6, game, { kind: "Explosión de hielo" }),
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
      damageEnemy(player, other, power, game, { kind: "Flecha de zarzas" }),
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
