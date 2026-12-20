import type { Ability, Content, Enemy, Game, Player, Point } from "./index";
import { talentBonus } from "./progression";
import { addEvent, damageEnemy } from "./combat";
import { roomBossFallen, suddenDeath } from "./dungeon";
import { detonateElite, minion } from "./elites";
import { requireRule } from "./rule-error";
import { distance } from "./targeting";

// Los restos nunca cambian de identidad, de bando ni de casilla. Cero
// rondas registra un cuerpo gastado hasta que termine la sala.
export function validateSpirits(game: Game) {
  for (const corpse of game.enemies) {
    const link = corpse.bound;
    if (link === undefined) continue;
    requireRule(
      game.status !== "LOBBY" &&
        !game.dungeon?.treasure &&
        corpse.hp === 0 &&
        minion(corpse) &&
        !corpse.revived &&
        !!link &&
        Number.isInteger(link.rounds) &&
        link.rounds >= 0 &&
        link.rounds <= 3 &&
        game.players.some(
          (p) => p.id === link.sourceId && p.classId === "necromancer",
        ),
      "INCOMPATIBLE_SAVE",
      "El espíritu guardado no corresponde a un cadáver y su invocador.",
    );
  }
}

// Empates por orden de formación. Un espíritu atraviesa los muros.
function nearest(origin: Point, candidates: Enemy[]) {
  return candidates.reduce((a, b) =>
    distance(origin, b) < distance(origin, a) ? b : a,
  );
}
const origin = ({ x, y }: Point) => [{ x, y }];

export function bindSpirits(
  game: Game,
  player: Player,
  target: Enemy,
  ability: Ability,
) {
  if (
    player.classId !== "necromancer" ||
    ability === "basic" ||
    !player.hp ||
    !game.enemies.some((e) => e.hp > 0)
  )
    return;
  const free = game.enemies.filter(
    (e) => !e.hp && minion(e) && !e.revived && !e.bound,
  );
  if (!free.length) return;
  const rounds = ability === "special" ? 3 : 1;
  for (const corpse of ability === "special" ? [nearest(target, free)] : free) {
    corpse.bound = { sourceId: player.id, rounds };
    addEvent(
      game,
      "BIND_SPIRIT",
      player.name + " alza el espíritu de " + corpse.name + ".",
      undefined,
      {
        actorId: player.id,
        targetId: corpse.id,
        path: origin(corpse),
        amount: rounds,
        ability,
      },
    );
  }
}

function tithe(game: Game, owner: Player, corpse: Enemy, content: Content) {
  const amount = Math.min(
    2 + talentBonus(owner, content, "tithe"),
    owner.stats.maxHp - owner.hp,
  );
  owner.hp += amount;
  addEvent(
    game,
    "SPIRIT_TITHE",
    "Diezmo de almas · " + owner.name + " recupera " + amount + " PV.",
    undefined,
    {
      actorId: owner.id,
      targetId: owner.id,
      path: origin(corpse),
      amount,
    },
  );
}

// Se ejecuta antes de la primera acción enemiga. Continuar una ruleta
// pendiente no repite esta tanda. Los vínculos de un invocador caído
// pierden duración sin golpear ni devolverle vida.
export function spiritPhase(game: Game, content: Content) {
  let killed = false;
  for (const corpse of game.enemies) {
    const link = corpse.bound;
    if (!link?.rounds) continue;
    link.rounds--;
    const owner = game.players.find((p) => p.id === link.sourceId);
    if (!owner?.hp || owner.crossed) continue;
    const living = game.enemies.filter((e) => e.hp > 0);
    if (!living.length) break;
    const target = nearest(corpse, living);
    const amount = damageEnemy(
      owner,
      target,
      4 + talentBonus(owner, content, "spirit"),
      game,
      {
        kind: "Golpe espectral",
        note: corpse.name,
      },
    );
    addEvent(
      game,
      "SPIRIT_STRIKE",
      "El espíritu de " +
        corpse.name +
        " causa " +
        amount +
        " de daño a " +
        target.name +
        ".",
      undefined,
      {
        actorId: owner.id,
        targetId: target.id,
        path: [...origin(corpse), { x: target.x, y: target.y }],
        amount,
      },
    );
    if (!target.hp) {
      killed = true;
      detonateElite(game, target);
      if (suddenDeath(game) && game.players.some((p) => !p.hp)) break;
    }
    if (!link.rounds && owner.hp > 0) tithe(game, owner, corpse, content);
    if (!target.hp && roomBossFallen(game)) break;
  }
  return killed;
}
