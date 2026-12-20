import type { Content, Game, Enemy, Player } from "./index";
import { validateRoad } from "./road";
import { validateAbyss } from "./abyss";
import { validateDungeon, suddenDeath } from "./dungeon";
import { addEvent, damagePlayer, statusDamage } from "./combat";
import { applyEffect } from "./status-effects";
import { clearPath, distance, same } from "./targeting";
import { enablePerception } from "./perception";
import { requireRule } from "./rule-error";

export function stageMap(game: Game, content: Content) {
  return game.stage === 2 ? content.sanctuary.map : content.map;
}

export function onBoard(player: Player) {
  return player.hp > 0 && !player.crossed;
}

export function enableSanctuary(game: Game, content: Content) {
  requireRule(
    game.stage !== 2 &&
      (game.status === "LOBBY" ||
        (game.stage === 1 &&
          game.status === "ACTIVE" &&
          game.players.every((p) => !onBoard(p)) &&
          game.players.some((p) => p.crossed && p.hp > 0))),
    "STAGE_LOCKED",
    "Todavía hay viajeros en el patio.",
  );
  const { map, enemies } = content.sanctuary;
  game.stage = 2;
  game.map = {
    minX: map.minX,
    minY: map.minY,
    width: map.width,
    height: map.height,
    walls: structuredClone(map.walls),
  };
  game.enemies = structuredClone(enemies);
  // Los cofres abandonados y su botín sin dueño pertenecen al patio.
  for (const chest of game.chests)
    if (chest.lootId && game.items[chest.lootId]?.ownerId === "")
      delete game.items[chest.lootId];
  game.sanctuaryVersion = 1;
  game.chests = structuredClone(content.sanctuary.chests);
  game.interactables = structuredClone(content.sanctuary.interactables);
  game.zones = structuredClone(content.sanctuary.zones);
  game.fountainUsed = [];
  delete game.fissure;
  for (const p of game.players) {
    Object.assign(p, map.spawns[p.slot]);
    if (p.hp > 0) p.hp += Math.ceil((p.stats.maxHp - p.hp) / 2);
    delete p.crossed;
    delete p.consecratedBuff;
    delete p.guardRound;
    delete p.effects;
  }
  game.pendingAttack = null;
  delete game.perceptionVersion;
  enablePerception(game);
  for (const enemy of game.enemies) {
    if (enemy.awareness)
      enemy.awareness.facing = enemy.x < 15 ? "E" : enemy.x > 27 ? "W" : "S";
  }
  if (game.status === "ACTIVE")
    addEvent(
      game,
      "STAGE",
      "Nivel 2 · Santuario de la Luna Sumergida. Derrotá a Selene.",
    );
}

function validSites(game: Game, content: Content) {
  // Nunca insertar obstáculos debajo de viajeros de un Santuario ya iniciado.
  if (game.sanctuaryVersion === undefined)
    return (
      !game.chests.length &&
      !game.zones.length &&
      !game.interactables.length &&
      !game.fountainUsed.length
    );
  const { zones, interactables, chests } = content.sanctuary;
  if (
    game.sanctuaryVersion !== 1 ||
    game.zones.length !== zones.length ||
    game.interactables.length !== interactables.length ||
    game.chests.length !== chests.length ||
    new Set(game.fountainUsed).size !== game.fountainUsed.length ||
    game.fountainUsed.some((id) => !game.players.some((p) => p.id === id))
  )
    return false;
  const pristine = game.status === "LOBBY";
  if (pristine && game.fountainUsed.length) return false;
  return (
    zones.every((z) =>
      game.zones.some(
        (a) =>
          a.id === z.id && same(a, z) && a.kind === z.kind && a.name === z.name,
      ),
    ) &&
    interactables.every((o) => {
      const a = game.interactables.find((e) => e.id === o.id);
      if (
        !a ||
        !same(a, o) ||
        a.kind !== o.kind ||
        a.name !== o.name ||
        a.itemDefinition !== o.itemDefinition ||
        (pristine && a.used)
      )
        return false;
      const picked = game.items[`${game.id}:${o.id}:gather`];
      return !picked || (a.used && picked.definitionId === o.itemDefinition);
    }) &&
    chests.every((c) => {
      const a = game.chests.find((e) => e.id === c.id);
      if (!a || !same(a, c) || (pristine && a.opened)) return false;
      const lootId = `${game.id}:${c.id}:loot`;
      const item = game.items[lootId];
      if (a.lootId === undefined)
        return !item && a.itemDefinition === c.itemDefinition;
      const def = content.items[a.itemDefinition];
      return (
        a.opened &&
        a.lootId === lootId &&
        (!item || item.definitionId === a.itemDefinition) &&
        (a.itemDefinition === c.itemDefinition ||
          (def?.slot === "weapon" && !!def.gear))
      );
    })
  );
}

export function validateStage(game: Game, content: Content) {
  validateAbyss(game);
  validateRoad(game);
  requireRule(
    !!game.dungeon || game.stage !== 3,
    "INCOMPATIBLE_SAVE",
    "Las Forjas solo se juegan en expedición.",
  );
  if (game.dungeon) return validateDungeon(game, content);
  const waiting = game.players.filter((p) => p.crossed);
  requireRule(
    !waiting.length ||
      (game.stage === 1 &&
        game.status === "ACTIVE" &&
        game.interactables.some((item) => item.kind === "pillar") &&
        game.interactables.every(
          (item) => item.kind !== "pillar" || item.used,
        ) &&
        game.players.some(onBoard) &&
        waiting.every(
          (p) =>
            p.hp > 0 &&
            p.id !== game.activePlayerId &&
            game.zones.some((z) => z.kind === "exit" && distance(p, z) <= 1),
        ) &&
        game.enemies.some((e) => e.id === content.finalBoss?.id && e.hp === 0)),
    "INCOMPATIBLE_SAVE",
    "Cruce de puerta inválido.",
  );
  if (game.stage !== 2) {
    requireRule(
      game.sanctuaryVersion === undefined &&
        !game.enemies.some((e) =>
          content.sanctuary.enemies.some(
            (t) => t.archetypeId === e.archetypeId,
          ),
        ),
      "INCOMPATIBLE_SAVE",
      "Enemigo fuera de su escenario.",
    );
    return;
  }
  const { map, enemies } = content.sanctuary;
  requireRule(
    validSites(game, content),
    "INCOMPATIBLE_SAVE",
    "Interactuables del Santuario inválidos.",
  );
  // Un cofre abierto sin botín siempre conserva su serpiente, incluso al morir.
  const snakes = game.chests.filter((c) => c.opened && c.lootId === undefined);
  const roster = [...enemies];
  for (const c of snakes) {
    requireRule(
      content.chestSnake,
      "INCOMPATIBLE_SAVE",
      "Falta la serpiente del cofre.",
    );
    roster.push({
      ...content.chestSnake,
      id: `${game.id}:${c.id}:snake`,
      x: c.x,
      y: c.y,
    });
  }
  const ids = new Set(game.enemies.map((e) => e.id));
  const living = [...game.players, ...game.enemies].filter((e) => e.hp > 0);
  const queen = game.enemies.find((e) => e.id === "selene");
  requireRule(
    game.perceptionVersion === 1 &&
      game.map.minX === map.minX &&
      game.map.minY === map.minY &&
      !!queen &&
      (game.status === "LOST" ||
        (game.status === "WON") === (queen.hp === 0)) &&
      game.map.width === map.width &&
      game.map.height === map.height &&
      game.map.walls.length === map.walls.length &&
      game.map.walls.every((p, i) => same(p, map.walls[i])) &&
      game.enemies.length === roster.length &&
      new Set(living.map((e) => e.x + "," + e.y)).size === living.length &&
      game.players.every((p) => p.hp <= p.stats.maxHp) &&
      ids.size === roster.length &&
      game.enemies.every((e) =>
        roster.some(
          (t) =>
            t.id === e.id &&
            t.archetypeId === e.archetypeId &&
            t.maxHp === e.maxHp &&
            e.hp <= e.maxHp,
        ),
      ) &&
      [...game.players, ...game.enemies].every(
        (e) =>
          map.terrain[e.y - map.minY]?.[e.x - map.minX] === "1" &&
          !game.chests.some((c) => same(e, c)),
      ),
    "INCOMPATIBLE_SAVE",
    "Mapa o apariciones del Santuario inválidos.",
  );
}

export function selenePhase(enemy: Enemy): 1 | 2 | 3 {
  return enemy.hp * 3 <= enemy.maxHp
    ? 3
    : enemy.hp * 3 <= 2 * enemy.maxHp
      ? 2
      : 1;
}

export function moonImpact(
  game: Game,
  enemy: Enemy,
  target: Player,
  amount: number,
  free: (x: number, y: number) => boolean,
) {
  if (!amount) return;
  const species = enemy.archetypeId;
  if (species === "selene") {
    if (suddenDeath(game) && game.players.some((p) => !p.hp)) return;
    const radius = selenePhase(enemy) - 1;
    const splash = Math.floor(amount / 2);
    if (!radius || !splash) return;
    for (const p of game.players)
      if (
        p !== target &&
        onBoard(p) &&
        distance(p, target) <= radius &&
        clearPath(game, target, p)
      ) {
        statusDamage(
          game,
          p,
          "Eclipse lunar",
          damagePlayer(p, splash, game, {
            actorId: enemy.id,
            kind: "Eclipse lunar",
          }),
          enemy.id,
        );
        if (!p.hp && suddenDeath(game)) return;
      }
    return;
  }
  if (!target.hp) return;
  if (species === "cursed-willow" && applyEffect(target, "root", enemy.id)) {
    addEvent(
      game,
      "STATUS_APPLIED",
      `Las raíces inmovilizan a ${target.name} durante su próximo turno.`,
      undefined,
      { targetId: target.id },
    );
  }
  if (species === "abyss-siren") {
    const dx = enemy.x - target.x,
      dy = enemy.y - target.y;
    const candidates = [
      { x: target.x + Math.sign(dx), y: target.y },
      { x: target.x, y: target.y + Math.sign(dy) },
    ];
    if (Math.abs(dy) > Math.abs(dx)) candidates.reverse();
    const step = candidates.find((p) => !same(p, target) && free(p.x, p.y));
    if (step) {
      const origin = { x: target.x, y: target.y };
      Object.assign(target, step);
      addEvent(
        game,
        "PULL",
        `El canto atrae a ${target.name} una casilla.`,
        undefined,
        { actorId: enemy.id, targetId: target.id, path: [origin, step] },
      );
    }
  }
}
