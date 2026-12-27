import type { Game, Content, Player, Enemy, Point, Dice } from "./index";
import { requireRule } from "./rule-error";
import { addEvent } from "./combat";
import { same } from "./targeting";
import { partyLimit } from "./party";
import { squad } from "./squad";
import { type SideQuest, validQuest } from "./side-quest";
import { fillEncounter } from "./encounter";
import { validBossVariant, type BossVariant } from "./boss-variants";
import {
  waveAttackBonus,
  waveHp,
  waveLayout,
  waveReinforcements,
} from "./abyss-combat";

type Room = 1 | 2 | 3;
type Stage = NonNullable<Game["stage"]>;
const expert = { reinforcements: 1, hpPercent: 125, damage: 3 };
const challenges = {
  historia: { reinforcements: 0, hpPercent: 75, damage: -2 },
  normal: { reinforcements: 0, hpPercent: 100, damage: 0 },
  dificil: { reinforcements: 1, hpPercent: 100, damage: 0 },
  descabellado: expert,
  hardcore: expert,
  tontin: { reinforcements: 2, hpPercent: 150, damage: 5 },
};
export type Challenge = keyof typeof challenges;

export interface Dungeon {
  quest?: SideQuest;
  variant?: BossVariant;
  formation?: 2;
  balance?: 2;
  encounterSeed?: number;
  broken?: Point[];
  finale?: true;
  bloodPact?: true;
  cursedRooms?: number[];
  room: Room;
  treasure: boolean;
  claimed: string[];
  ready: string[];
  absent?: string[];
  challenge?: Challenge;
  difficulty?: Difficulty;
}

export function suddenDeath(game: Game) {
  const challenge = game.dungeon?.challenge;
  return challenge === "hardcore" || challenge === "tontin";
}

// La formación de la antesala no adelanta los refuerzos ni la vida de Tontín.
function encounterChallenge(game: Game): Challenge {
  return game.status === "LOBBY"
    ? "normal"
    : (game.dungeon?.challenge ?? "normal");
}

interface Difficulty {
  players: number;
  enemyHpPercent: number;
  bossHpPercent: number;
  enemyAttack: number;
  bossAttack: number;
}

// Balance provisional por encima de la pareja base. Contamos a todos los
// viajeros inscritos, incluidos los que hayan caído o estén desconectados.
export function difficultyFor(
  players: number,
  balance?: Dungeon["balance"],
): Difficulty | undefined {
  if (players <= 2) return;
  const extra = players - 2;
  return {
    players,
    enemyHpPercent: 100 + extra * (balance === 2 ? 20 : 30),
    bossHpPercent: 100 + extra * 40,
    enemyAttack: Math.floor(extra / (balance === 2 ? 3 : 2)),
    bossAttack: Math.ceil(extra / 2),
  };
}

function isBoss(kind: string) {
  return (
    kind === "final-boss" ||
    kind === "selene" ||
    kind === "varkhul" ||
    kind === "host"
  );
}

export function dungeonAttackBonus(game: Game, enemy: Enemy) {
  const difficulty = game.dungeon?.difficulty;
  const boss = isBoss(enemy.archetypeId ?? enemy.id);
  const bonus = boss ? difficulty?.bossAttack : difficulty?.enemyAttack;
  const challenge = encounterChallenge(game);
  // Dar margen para aprender a esquivar en el patio sin modificar jefes,
  // trampas, auras ni los duelos individuales del laboratorio.
  const intro =
    game.dungeon?.balance === 2 &&
    game.stage === 1 &&
    game.dungeon.room === 1 &&
    game.players.length >= 2 &&
    challenge === "normal" &&
    !boss;
  return (
    (bonus ?? 0) +
    challenges[challenge].damage +
    waveAttackBonus(game, enemy, boss) -
    (intro ? 2 : 0)
  );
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

// El primer refuerzo presiona de cerca y el segundo cubre desde atrás.
const reinforcements = {
  1: [
    { kind: "goblin", name: "Goblin veterano" },
    { kind: "goblin-archer", name: "Tirador goblin" },
  ],
  2: [
    { kind: "moon-specter", name: "Vigía lunar" },
    { kind: "abyss-siren", name: "Voz del abismo" },
  ],
  3: [
    { kind: "ash-miner", name: "Minero veterano" },
    { kind: "lava-imp", name: "Diablillo ígneo" },
  ],
};
const reinforcementPositions = {
  1: [
    [5, 4],
    [7, 1],
  ],
  2: [
    [5, 1],
    [8, 3],
  ],
  3: [
    [6, 4],
    [7, 2],
  ],
};

// El laboratorio usa exactamente los mismos dos redondeos que la expedición.
export function scaledEnemyHp(
  kind: string,
  base: number,
  challenge: Challenge,
  light: boolean,
  difficulty?: Difficulty,
) {
  // Las tropas adicionales crecen en número en vez de multiplicar sus PV.
  const percent = light
    ? 50
    : isBoss(kind)
      ? difficulty?.bossHpPercent
      : difficulty?.enemyHpPercent;
  const partyHp = Math.round((base * (percent ?? 100)) / 100);
  return Math.round((partyHp * challenges[challenge].hpPercent) / 100);
}

function roster(game: Game, content: Content): Enemy[] {
  const stage = game.stage!;
  const { room, difficulty, finale, formation, encounterSeed } = game.dungeon!;
  const squadSize = formation && game.players.length;
  const abyss = game.status === "LOBBY" ? undefined : game.abyss;
  const challenge = encounterChallenge(game);
  const rules = challenges[challenge];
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
  function spawn(kind: string, x: number, y: number, light = false): Enemy {
    const template =
      kind === "final-boss"
        ? content.finalBoss
        : templates.find((e) => (e.archetypeId ?? e.id) === kind);
    requireRule(template, "MISSING_ENEMY", "Falta un enemigo de esta sala.");
    const enemy = {
      ...structuredClone(template),
      id: kind,
      archetypeId: kind,
      x,
      y,
    };
    const maxHp = scaledEnemyHp(
      kind,
      abyss ? waveHp(abyss, enemy, content) : template.maxHp,
      challenge,
      light,
      difficulty,
    );
    return { ...enemy, maxHp, hp: maxHp };
  }
  const fixed =
    encounterSeed !== undefined && room !== 3 ? [] : layouts[stage][room - 1];
  const enemies = (finale ? ["host"] : fixed).map((kind, index) => {
    const [x, y] = positions[index];
    return spawn(kind, x, y);
  });
  // El rey actúa primero y conserva la prioridad en marcas superpuestas.
  if (stage === 1 && room === 3) {
    for (const { id, kind, name, x, y } of royalGuard)
      enemies.push({ ...spawn(kind, x, y), id, name });
  }
  const [rogue, ranged] = layouts[stage][0];
  const [tank, support] = layouts[stage][1];
  const kinds = { tank, rogue, ranged, support };
  const map = roomMap(room, stage);
  if (encounterSeed !== undefined) {
    fillEncounter(enemies, {
      seed: encounterSeed,
      stage,
      room,
      players: game.players.length,
      reinforcements: rules.reinforcements,
      kinds,
      variants: content.enemyVariants,
      map,
      spawn,
    });
    return enemies;
  }
  // El Abismo y las salas guardadas sin semilla usan la distribución original.
  const formationPlan =
    squadSize === undefined
      ? undefined
      : squad(room, squadSize, kinds, map.walls, enemies);
  for (const [i, unit] of (formationPlan?.additions ?? []).entries()) {
    const enemy = spawn(unit.kind, unit.x, unit.y, true);
    enemies.push({
      ...enemy,
      id: `squad-${stage}-${room}-${i + 1}`,
      name: `${enemy.name} · ${unit.number}`,
    });
  }
  for (let i = 0; i < rules.reinforcements; i++) {
    const { kind, name } = reinforcements[stage][i];
    const [oldX, oldY] = reinforcementPositions[room][i];
    const { x, y } = formationPlan?.position(i === 0 ? "rogue" : "ranged") ?? {
      x: oldX,
      y: oldY,
    };
    enemies.push({
      ...spawn(kind, x, y),
      id: `reinforcement-${stage}-${room}-${i + 1}`,
      name,
    });
  }
  if (abyss) {
    const { sovereign } = waveLayout(abyss.wave);
    if (sovereign) enemies[0].name = sovereign;
    waveReinforcements(
      abyss.wave,
      map,
      enemies,
      kinds,
      spawn,
      rules.reinforcements,
    );
  }
  return enemies;
}

// La primera sala se crea antes de que se unan los jugadores. Al iniciar
// y al cambiar de fase siempre se parte de las plantillas originales.
export function prepareDungeonEnemies(
  game: Game,
  content: Content,
  dice: Dice | undefined,
) {
  const d = game.dungeon!;
  // Se fija al crear el encuentro. Una ruleta o sala recuperada conserva
  // sus valores hasta la siguiente transición.
  if (game.tactical && game.status !== "LOBBY" && !game.abyss) d.balance = 2;
  const difficulty = difficultyFor(game.players.length, d.balance);
  if (difficulty) d.difficulty = difficulty;
  if (game.status !== "LOBBY") d.formation = 2;
  if (game.status !== "LOBBY" && !game.abyss) {
    const seed = dice?.(2 ** 32);
    requireRule(
      seed !== undefined && validSeed(seed),
      "INVALID_ROLL",
      "La tirada de formación no es válida.",
    );
    d.encounterSeed = seed;
  }
  game.enemies = roster(game, content);
}

function validSeed(seed: number) {
  return Number.isInteger(seed) && seed >= 1 && seed <= 2 ** 32;
}

function prepareRoom(
  game: Game,
  content: Content,
  stage: Stage,
  room: Room,
  dice: Dice | undefined,
  challenge = game.dungeon?.challenge,
  finale = false,
) {
  game.stage = stage;
  game.dungeon = {
    ...(game.dungeon?.cursedRooms && { cursedRooms: game.dungeon.cursedRooms }),
    room,
    treasure: false,
    claimed: [],
    ready: [],
    ...(finale && { finale: true as const }),
    ...(challenge && { challenge }),
  };
  game.map = roomMap(room, stage);
  prepareDungeonEnemies(game, content, dice);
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
    delete p.comboShield;
    delete p.consecratedBuff;
  }
}

export function enableDungeon(
  game: Game,
  content: Content,
  stage: 1 | 2,
  challenge?: Challenge,
) {
  requireRule(
    game.status === "LOBBY" && !game.dungeon && !game.players.length,
    "WRONG_PHASE",
    "La expedición ya empezó.",
  );
  requireRule(
    challenge === undefined || Object.hasOwn(challenges, challenge),
    "INVALID_CHALLENGE",
    "La dificultad no está disponible.",
  );
  prepareRoom(game, content, stage, 1, undefined, challenge);
}

export function dungeonSpawn(slot: number) {
  return { ...spawns[slot] };
}

export function prepareWave(game: Game, content: Content) {
  const { wave } = game.abyss!;
  const { stage, room } = waveLayout(wave);
  prepareRoom(game, content, stage, room, undefined);
  game.round = 1;
  game.activePlayerId = game.players[0].id;
}

export function beginFinale(game: Game, content: Content, dice: Dice) {
  const d = game.dungeon;
  requireRule(
    game.status === "WON" &&
      game.stage === 3 &&
      d?.room === 3 &&
      d.treasure &&
      !d.finale &&
      d.ready.length === game.players.length,
    "WRONG_PHASE",
    "La última apuesta solo se abre al salir de las Forjas.",
  );
  game.status = "ACTIVE";
  prepareRoom(game, content, 3, 3, dice, d.challenge, true);
  game.round = 1;
  game.activePlayerId = game.players[0].id;
  addEvent(
    game,
    "ROOM_START",
    "La última apuesta · El Anfitrión reclama sus almas.",
  );
}

// El laboratorio permite colocar varios jefes sin un objetivo de sala.
export function roomBossFallen(game: Game) {
  return (
    game.dungeon?.room === 3 &&
    !game.dungeon.treasure &&
    !game.labDamage &&
    game.enemies.some((e) => !e.hp && isBoss(e.archetypeId ?? e.id))
  );
}

export function defeatEscort(game: Game) {
  // Conservamos los cuerpos y sus identidades sin atribuir golpes, bajas
  // ni efectos de muerte al viajero que remató al jefe.
  const survivors = game.enemies.filter((e) => e.hp > 0);
  if (!survivors.length) return;
  for (const enemy of survivors) {
    enemy.hp = 0;
    delete enemy.effects;
  }
  addEvent(game, "ESCORT_FALL", "¡Cayó el jefe y con él toda su escolta!");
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
  delete d.variant;
  if (d.finale) {
    game.status = "WON";
    addEvent(
      game,
      "WON",
      "El último naipe arde. Las almas cautivas cruzan el umbral.",
    );
  } else d.treasure = true;
  for (const enemy of game.enemies) delete enemy.bound;
  game.activePlayerId = null;
  game.turnDeadlineAt = null;
  game.turnRemainingMs = 0;
  game.pendingAttack = null;
  delete game.wheel;
  delete game.enemySequence;
  game.movementLeft = 0;
  game.actionUsed = false;
  delete game.fissure;
  if (d.finale) return;
  addEvent(
    game,
    "TREASURE",
    game.abyss
      ? `Oleada ${game.abyss.wave} superada.`
      : d.room === 3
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

export function readyRoom(
  game: Game,
  player: Player,
  content: Content,
  dice: Dice,
) {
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
  prepareRoom(game, content, stage, room, dice);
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
  checkSave(validBossVariant(game));
  checkSave(validQuest(game, suddenDeath(game)));
  if (d.balance !== undefined)
    checkSave(
      d.balance === 2 && !!game.tactical && d.encounterSeed !== undefined,
    );
  if (d.encounterSeed !== undefined)
    checkSave(
      validSeed(d.encounterSeed) &&
        d.formation === 2 &&
        !game.abyss &&
        !game.labDamage,
    );
  if (game.abyss) {
    const layout = waveLayout(game.abyss.wave);
    checkSave(
      game.stage === layout.stage &&
        d.room === layout.room &&
        !!game.tactical &&
        !d.finale &&
        !game.labDamage &&
        game.status !== "WON" &&
        (game.status === "LOBBY" ? game.abyss.wave === 1 : d.formation === 2),
    );
  }
  if (d.formation !== undefined)
    checkSave(
      d.formation === 2 &&
        game.status !== "LOBBY" &&
        game.players.length >= 2 &&
        game.players.length <= partyLimit,
    );
  if (d.finale !== undefined)
    checkSave(
      d.finale === true &&
        game.stage === 3 &&
        d.room === 3 &&
        !d.treasure &&
        game.status !== "LOBBY" &&
        !game.roadStop,
    );
  checkSave(
    !!game.stage &&
      [1, 2, 3].includes(d.room) &&
      (d.challenge === undefined || Object.hasOwn(challenges, d.challenge)) &&
      !game.sanctuaryVersion &&
      !game.perceptionVersion &&
      !game.chests.length &&
      !game.interactables.length &&
      !game.zones.length &&
      !game.fountainUsed.length,
  );
  if (suddenDeath(game)) {
    const fallen = game.players.some((p) => p.hp === 0);
    checkSave(fallen === (game.status === "LOST"));
    if (fallen)
      checkSave(
        !d.treasure &&
          game.activePlayerId === null &&
          !game.pendingAttack &&
          !game.wheel &&
          !game.enemySequence,
      );
  }
  const map = roomMap(d.room, game.stage);
  if (d.broken !== undefined) {
    checkSave(
      !!game.tactical &&
        d.formation === 2 &&
        Array.isArray(d.broken) &&
        d.broken.length > 0 &&
        d.broken.length <= map.walls.length,
    );
    for (const cell of d.broken) {
      const index = map.walls.findIndex((w) => cell && same(w, cell));
      checkSave(index >= 0);
      map.walls.splice(index, 1);
    }
  }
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
  // Sin ajuste persistido, las campañas anteriores terminan la fase con
  // su formación original y adoptan la dificultad al pasar de sala.
  if (d.difficulty !== undefined) {
    const expected = difficultyFor(game.players.length, d.balance);
    const saved = d.difficulty;
    checkSave(
      game.status !== "LOBBY" &&
        game.players.length <= partyLimit &&
        !!expected &&
        !!saved &&
        Object.keys(saved).length === Object.keys(expected).length &&
        saved.players === expected.players &&
        saved.enemyHpPercent === expected.enemyHpPercent &&
        saved.bossHpPercent === expected.bossHpPercent &&
        saved.enemyAttack === expected.enemyAttack &&
        saved.bossAttack === expected.bossAttack,
    );
  }
  if (
    (d.formation || d.challenge) &&
    game.status !== "LOBBY" &&
    game.players.length > 2
  )
    checkSave(!!d.difficulty);
  const formation = roster(game, content);
  // Las partidas que ya estaban ante el rey solitario mantienen su formación.
  const throne = game.stage === 1 && d.room === 3;
  const enemies =
    throne &&
    !d.formation &&
    !d.challenge &&
    !d.difficulty &&
    game.enemies.length === 1
      ? formation.slice(0, 1)
      : formation;
  checkSave(
    game.enemies.length === enemies.length &&
      (!throne || game.enemies[0].id === "final-boss") &&
      enemies.every((t, i) => {
        const e =
          d.formation || d.challenge
            ? game.enemies[i]
            : game.enemies.find((e) => e.id === t.id);
        return (
          !!e &&
          e.id === t.id &&
          ((!game.abyss && d.encounterSeed === undefined) ||
            e.name === t.name) &&
          e.archetypeId === t.archetypeId &&
          (!d.formation ||
            (e.range === t.range &&
              e.movement === t.movement &&
              e.defense === t.defense &&
              e.resistance === t.resistance &&
              e.accuracy === t.accuracy &&
              e.dodge === t.dodge &&
              e.agility === t.agility)) &&
          e.maxHp === t.maxHp &&
          e.hp >= 0 &&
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
  if (d.absent)
    checkSave(
      d.treasure &&
        d.absent.length > 0 &&
        new Set(d.absent).size === d.absent.length &&
        d.absent.every((id) => d.ready.includes(id)),
    );
  // Se pueden descartar premios. Los que quedan deben corresponder a su
  // dueño original y a una sala ya superada, incluso después de una entrega.
  for (const [id, item] of Object.entries(game.items)) {
    if (
      !id.includes(":treasure:") &&
      !item.definitionId.startsWith("treasure-")
    )
      continue;
    const originId = item.originId ?? item.ownerId;
    const owner = game.players.find((p) => p.id === originId);
    const prefix = `${originId}:treasure:`;
    const match = /^([123]):([123])(:potion)?$/.exec(id.slice(prefix.length));
    checkSave(!!owner && !!match && id.startsWith(prefix) && item.id === id);
    const stage = Number(match[1]) as Stage;
    const room = Number(match[2]) as Room;
    if (!match[3])
      checkSave(
        !!item.gear?.cursed ===
          !!d.cursedRooms?.includes((stage - 1) * 3 + room),
      );
    checkSave(
      stage < game.stage! ||
        (stage === game.stage &&
          (room < d.room ||
            (room === d.room && d.finale === true) ||
            (room === d.room && d.treasure && d.claimed.includes(originId)))),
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
        (game.status !== "WON" ||
          (d.finale === true &&
            game.enemies.every((e) => e.hp === 0) &&
            game.players.some((p) => p.hp > 0) &&
            game.activePlayerId === null &&
            !game.pendingAttack &&
            game.turnDeadlineAt == null)) &&
        (game.status !== "ACTIVE" ||
          (game.enemies.some((e) => e.hp > 0) &&
            game.players.some(
              (p) => p.id === game.activePlayerId && p.hp > 0,
            ))),
    );
  }
}
