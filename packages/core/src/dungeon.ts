import type { Game, Content, Player, Enemy, Point, Dice } from "./index";
import { requireRule } from "./rule-error";
import { addEvent } from "./combat";
import { same } from "./targeting";

type Room = 1 | 2 | 3;
type Stage = NonNullable<Game["stage"]>;
export interface Dungeon {
  room: Room;
  treasure: boolean;
  claimed: string[];
  ready: string[];
}

const layouts = {
  1: [
    ["goblin", "goblin-archer"],
    ["sentinel", "wisp", "goblin-archer"],
    ["final-boss"],
  ],
  2: [
    ["moon-specter", "abyss-siren"],
    ["crystal-guardian", "cursed-willow", "moon-specter"],
    ["selene"],
  ],
  3: [
    ["ash-miner", "lava-imp"],
    ["iron-warden", "ember-smith", "ash-miner"],
    ["varkhul"],
  ],
};

const spawns = [
  { x: 1, y: 3 },
  { x: 2, y: 4 },
  { x: 1, y: 2 },
  { x: 2, y: 1 },
  { x: 1, y: 5 },
  { x: 0, y: 3 },
];

const forgeWalls = {
  1: [
    [3, 1],
    [5, 5],
    [7, 3],
  ],
  2: [
    [3, 2],
    [3, 4],
    [6, 1],
    [6, 4],
    [8, 5],
  ],
  3: [
    [3, 1],
    [3, 5],
    [8, 1],
    [8, 5],
  ],
};
export function roomMap(room: Room, stage: Stage = 1) {
  const width = room === 1 ? 9 : 11;
  const walls =
    stage === 3
      ? forgeWalls[room].map(([x, y]) => ({ x, y }))
      : room === 1
        ? [
            { x: 4, y: 0 },
            { x: 4, y: 6 },
          ]
        : room === 2
          ? [
              { x: 4, y: 2 },
              { x: 4, y: 5 },
              { x: 7, y: 1 },
              { x: 7, y: 4 },
            ]
          : [
              { x: 3, y: 0 },
              { x: 3, y: 6 },
              { x: 8, y: 0 },
              { x: 8, y: 6 },
            ];
  return { minX: 0, minY: 0, width, height: 7, walls };
}

const royalGuard = [
  { id: "royal-guard-1", kind: "goblin", name: "Guardia real I", x: 5, y: 2 },
  { id: "royal-guard-2", kind: "goblin", name: "Guardia real II", x: 5, y: 4 },
  {
    id: "royal-archer",
    kind: "goblin-archer",
    name: "Arquero real",
    x: 7,
    y: 3,
  },
];

function roster(stage: Stage, room: Room, content: Content): Enemy[] {
  const templates =
    stage === 3
      ? content.forgeEnemies
      : stage === 2
        ? content.sanctuary.enemies
        : content.enemies;
  const positions =
    room === 1
      ? [
          [4, 3],
          [6, 2],
        ]
      : room === 2
        ? [
            [5, 3],
            [7, 2],
            [6, 5],
          ]
        : [[6, 3]];
  function spawn(kind: string, x: number, y: number): Enemy {
    const template =
      kind === "final-boss"
        ? content.finalBoss
        : templates.find((e) => (e.archetypeId ?? e.id) === kind);
    requireRule(template, "MISSING_ENEMY", "Falta un enemigo de esta sala.");
    return {
      ...structuredClone(template),
      id: kind,
      archetypeId: kind,
      x,
      y,
      hp: template.maxHp,
    };
  }
  const enemies = layouts[stage][room - 1].map((kind, index) => {
    const [x, y] = positions[index];
    return spawn(kind, x, y);
  });
  // El rey actúa primero y conserva la prioridad en marcas superpuestas.
  if (stage === 1 && room === 3) {
    for (const { id, kind, name, x, y } of royalGuard)
      enemies.push({ ...spawn(kind, x, y), id, name });
  }
  return enemies;
}

function prepareRoom(game: Game, content: Content, stage: Stage, room: Room) {
  game.stage = stage;
  game.dungeon = { room, treasure: false, claimed: [], ready: [] };
  game.map = roomMap(room, stage);
  game.enemies = roster(stage, room, content);
  game.chests = [];
  game.interactables = [];
  game.zones = [];
  game.fountainUsed = [];
  delete game.fissure;
  delete game.perceptionVersion;
  delete game.sanctuaryVersion;
  game.pendingAttack = null;
  game.phase = "MOVEMENT";
  game.movementRoll = null;
  game.movementLeft = 0;
  game.movementSpent = 0;
  game.actionUsed = false;
  game.encounterMode = game.movementMode = "COMBAT";
  for (const p of game.players) {
    Object.assign(p, spawns[p.slot]);
    p.hp = p.stats.maxHp;
    delete p.effects;
    delete p.tonic;
    delete p.guardRound;
    delete p.consecratedBuff;
  }
}

export function enableDungeon(game: Game, content: Content, stage: 1 | 2) {
  requireRule(
    game.status === "LOBBY" && !game.dungeon && !game.players.length,
    "WRONG_PHASE",
    "La expedición ya empezó.",
  );
  prepareRoom(game, content, stage, 1);
}

export function dungeonSpawn(slot: number) {
  return { ...spawns[slot] };
}

export function clearRoom(game: Game) {
  const d = game.dungeon;
  if (
    !d ||
    d.treasure ||
    game.status !== "ACTIVE" ||
    game.enemies.some((e) => e.hp > 0)
  )
    return;
  d.treasure = true;
  game.activePlayerId = null;
  game.turnDeadlineAt = null;
  game.turnRemainingMs = 0;
  game.pendingAttack = null;
  game.movementLeft = 0;
  game.actionUsed = false;
  delete game.fissure;
  addEvent(
    game,
    "TREASURE",
    d.room === 3
      ? "Tesoro del jefe · Armas legendarias"
      : "Sala del tesoro desbloqueada.",
  );
}

const rewards = {
  1: [
    { key: "helm", slot: "helmet" },
    { key: "boots", slot: "boots" },
    { key: "legendary", slot: "weapon" },
  ],
  2: [
    { key: "chest", slot: "chest" },
    { key: "crown", slot: "helmet" },
    { key: "eclipse", slot: "weapon" },
  ],
  3: [
    { key: "gauntlets", slot: "gloves" },
    { key: "greaves", slot: "pants" },
    { key: "inferno", slot: "weapon" },
  ],
} as const;

export function treasureSlot(game: Game) {
  return rewards[game.stage!][game.dungeon!.room - 1].slot;
}

function variants(content: Content, player: Player, stage: Stage, room: Room) {
  const { key, slot } = rewards[stage][room - 1];
  const ids = content.treasureVariants[`${player.classId}-set-${key}`];
  requireRule(
    ids?.length === 3 &&
      new Set(ids.map((id) => content.items[id]?.gear?.affix.stat)).size ===
        3 &&
      ids.every((id) => {
        const item = content.items[id];
        return (
          item?.slot === slot &&
          item.allowedClasses.length === 1 &&
          item.allowedClasses[0] === player.classId &&
          item.gear?.set.id === player.classId &&
          (slot !== "weapon" || item.gear.rarity === "legendary")
        );
      }),
    "CHEST_CONTENT_UNAVAILABLE",
    "El contenido del cofre no está disponible.",
  );
  return ids;
}

export function rollTreasure(
  game: Game,
  player: Player,
  content: Content,
  dice: Dice,
) {
  const ids = variants(content, player, game.stage!, game.dungeon!.room);
  const roll = dice(ids.length);
  requireRule(
    Number.isInteger(roll) && roll >= 1 && roll <= ids.length,
    "INVALID_ROLL",
    "La tirada del cofre no es válida.",
  );
  return ids[roll - 1];
}

export function readyRoom(game: Game, player: Player, content: Content) {
  const d = game.dungeon!;
  requireRule(
    d.claimed.includes(player.id),
    "CHEST_CLOSED",
    "Abrí tu cofre antes de avanzar.",
  );
  d.ready.push(player.id);
  addEvent(game, "READY", player.name + " está listo.", undefined, {
    actorId: player.id,
  });
  if (d.ready.length !== game.players.length) return;
  if (game.stage === 3 && d.room === 3) {
    game.status = "WON";
    addEvent(game, "WON", "Varkhul ha caído. Las Forjas del Abismo se apagan.");
    return;
  }
  const stage = d.room === 3 ? (game.stage === 1 ? 2 : 3) : game.stage!;
  const room = d.room === 3 ? 1 : d.room === 1 ? 2 : 3;
  prepareRoom(game, content, stage, room);
  game.round = 1;
  game.activePlayerId = game.players[0].id;
  addEvent(
    game,
    "ROOM_START",
    `Nivel ${stage} · Fase ${room} de 3. Turno de ${game.players[0].name}.`,
  );
}

export function validateDungeon(game: Game, content: Content) {
  const d = game.dungeon!;
  function checkSave(ok: boolean): asserts ok {
    requireRule(ok, "INCOMPATIBLE_SAVE", "La sala guardada es incompatible.");
  }
  checkSave(
    !!game.stage &&
      [1, 2, 3].includes(d.room) &&
      !game.sanctuaryVersion &&
      !game.perceptionVersion &&
      !game.chests.length &&
      !game.interactables.length &&
      !game.zones.length &&
      !game.fountainUsed.length,
  );
  const map = roomMap(d.room, game.stage);
  const inside = (p: Point) =>
    p.x >= 0 &&
    p.x < map.width &&
    p.y >= 0 &&
    p.y < map.height &&
    !map.walls.some((w) => same(w, p));
  checkSave(
    game.map.width === map.width &&
      game.map.height === map.height &&
      game.map.minX === 0 &&
      game.map.minY === 0 &&
      game.map.walls.length === map.walls.length &&
      game.map.walls.every((w, i) => same(w, map.walls[i])),
  );
  const formation = roster(game.stage!, d.room, content);
  // Las partidas que ya estaban ante el rey solitario mantienen su formación.
  const throne = game.stage === 1 && d.room === 3;
  const enemies =
    throne && game.enemies.length === 1 ? formation.slice(0, 1) : formation;
  checkSave(
    game.enemies.length === enemies.length &&
      (!throne || game.enemies[0].id === "final-boss") &&
      enemies.every((t) => {
        const e = game.enemies.find((e) => e.id === t.id);
        return (
          !!e &&
          e.archetypeId === t.archetypeId &&
          e.maxHp === t.maxHp &&
          e.hp <= e.maxHp &&
          inside(e)
        );
      }),
  );
  const live = [...game.players, ...game.enemies].filter((p) => p.hp > 0);
  checkSave(
    new Set(live.map((p) => p.x + "," + p.y)).size === live.length &&
      game.players.every(
        (p) => inside(p) && !p.crossed && p.hp <= p.stats.maxHp,
      ),
  );
  checkSave(
    new Set(d.claimed).size === d.claimed.length &&
      new Set(d.ready).size === d.ready.length &&
      d.claimed.every((id) => game.players.some((p) => p.id === id)) &&
      d.ready.every((id) => d.claimed.includes(id)),
  );
  // Se pueden descartar premios. Los que quedan deben corresponder a su
  // propietario y a una sala ya superada, incluso después de cambiar de nivel.
  for (const [id, item] of Object.entries(game.items)) {
    if (
      !id.includes(":treasure:") &&
      !item.definitionId.startsWith("treasure-")
    )
      continue;
    const owner = game.players.find((p) => p.id === item.ownerId);
    const prefix = `${item.ownerId}:treasure:`;
    const match = /^([123]):([123])(:potion)?$/.exec(id.slice(prefix.length));
    checkSave(!!owner && !!match && id.startsWith(prefix) && item.id === id);
    const stage = Number(match[1]) as Stage;
    const room = Number(match[2]) as Room;
    checkSave(
      stage < game.stage! ||
        (stage === game.stage &&
          (room < d.room ||
            (room === d.room &&
              d.treasure &&
              d.claimed.includes(item.ownerId)))),
    );
    checkSave(
      match[3]
        ? ["potion", "tonic", "cleanse"].includes(item.definitionId)
        : variants(content, owner, stage, room).includes(item.definitionId),
    );
  }
  if (d.treasure) {
    checkSave(
      game.enemies.every((e) => e.hp === 0) &&
        game.players.some((p) => p.hp > 0) &&
        !game.pendingAttack &&
        game.activePlayerId === null &&
        game.turnDeadlineAt == null &&
        (game.status === "WON"
          ? // Partidas anteriores a las Forjas concluían al derrotar a Selene.
            (game.stage === 2 || game.stage === 3) &&
            d.room === 3 &&
            d.ready.length === game.players.length
          : game.status === "ACTIVE" && d.ready.length < game.players.length),
    );
  } else {
    checkSave(
      !d.claimed.length &&
        !d.ready.length &&
        game.status !== "WON" &&
        (game.status !== "ACTIVE" ||
          (game.enemies.some((e) => e.hp > 0) &&
            game.players.some(
              (p) => p.id === game.activePlayerId && p.hp > 0,
            ))),
    );
  }
}
