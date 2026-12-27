import { assignBossVariant, furyBonus } from "./boss-variants";
import { takeCharm, type Charm } from "./secret-room";
import {
  abyssVote,
  abyssBuy,
  enableAbyss,
  readyWave,
  waveCleared,
  type Abyss,
} from "./abyss";
export { enableAbyss, type Abyss };
import {
  aimWindow,
  dodgeWindow,
  legacyAttack,
  resolveWheel,
  type WheelResult,
  openWheel,
  strongAttack,
  validateWheel,
  type Wheel,
} from "./combat-wheel";
import {
  assignElite,
  assertEliteState,
  detonateElite,
  drainLife,
  rageBonus,
  raiseMinion,
  type Elite,
} from "./elites";
import { finishComboWindow, expireEnemyEffects } from "./combos";
import { spiritPhase, validateSpirits } from "./necromancy";
import {
  addEvent,
  damage,
  damageEnemy,
  damagePlayer,
  statusDamage,
  evasion,
  dodged,
  counterattack,
  isCritical,
} from "./combat";
import {
  clearPath,
  distance,
  same,
  ultimateTargets,
  validPendingAttack,
} from "./targeting";
export { validPendingAttack };
import {
  clearRoom,
  defeatEscort,
  roomBossFallen,
  beginFinale,
  enableDungeon,
  dungeonAttackBonus,
  dungeonSpawn,
  suddenDeath,
  prepareDungeonEnemies,
  readyRoom,
  rollTreasure,
  treasureSlot,
  type Dungeon,
} from "./dungeon";
export { enableDungeon, roomMap, treasureSlot } from "./dungeon";
import { advanceQuest, startQuest } from "./side-quest";
import {
  trackRound,
  validateRoundData,
  type RoundSummary,
} from "./round-summary";
import {
  initLab,
  resolveLab,
  type LabCommands,
  type LabConfig,
  type LabRolls,
} from "./lab";
export {
  labEnemies,
  type LabCommands,
  type LabConfig,
  type LabRolls,
} from "./lab";
import {
  beginStop,
  stopIndex,
  makeDeal,
  leaveStop,
  recordResults,
  type RoadStop,
  type RoadChoice,
} from "./road";
import { offerCouncil, pendingCurse, vote } from "./council";
import { transfer, type TransferAction } from "./transfers";
import {
  canOwnItem,
  freeItemSlot,
  itemSlots,
  validItemOrigin,
} from "./inventory";
export { canOwnItem };
import { resolveHits } from "./resolve-hits";
import { recordImpact, type LabDamage } from "./lab-damage";
export type { LabDamage };
import { changePause, validatePause } from "./pause";
import { assist, interceptHit } from "./assists";
import {
  beginPlan,
  breakWall,
  commitPlan,
  nextOrder,
  validatePlan,
  restartPlan,
  type BattlePlan,
  type PlanAction,
} from "./battle-plan";
import { coverPenalty, enemyOrder, inspectField } from "./battlefield";
import { incomingStrike } from "./tactical-balance";
export { planView } from "./battle-plan";
export type { BattleOrder, BattlePlan } from "./battle-plan";
import { castRoyalHex, intercept, resolveHazards } from "./dungeon-tactics";
import {
  enemyRole,
  enemySteps,
  flankBonus,
  magicAttack,
  supportBonus,
  tacticalScore,
} from "./enemy-tactics";
export { enemyRole, supportBonus };
export { dangerTiles } from "./dungeon-tactics";
import {
  enableSanctuary,
  moonImpact,
  onBoard,
  stageMap,
  selenePhase,
} from "./sanctuary";
export { enableSanctuary, validateStage, selenePhase } from "./sanctuary";
import {
  ageMemory,
  assertPerception,
  canSee,
  face,
  isStealth,
  observe,
  visibleHeroes,
  type Awareness,
} from "./perception";
export {
  enablePerception,
  enemyVisions,
  visionView,
  canSee,
  isStealth,
  assertPerception,
} from "./perception";
import {
  equipmentBonuses,
  equipmentDamage,
  matchesDefinition,
  nextGearReward,
  type Gear,
} from "./gear";
export { nextGearReward, type Gear };
import { RuleError, requireRule } from "./rule-error";
import {
  awardProgress,
  progressView,
  learnTalent,
  talentBonus,
  type Progression,
} from "./progression";
export { RuleError };
export { progressView, validProgress } from "./progression";
export { damage, clearPath, distance };
import {
  applyEffect,
  expireEffects,
  findEffect,
  type StatusEffect,
} from "./status-effects";
export type { StatusEffect } from "./status-effects";
import { movementTotal, spentSteps } from "./movement";
export { movementTotal };
import { focused, guardFor } from "./passives";
export { passiveState } from "./passives";

import { partyLimit, classBlocked } from "./party";
export { partyLimit, classBlocked, validParty } from "./party";

export type ClassId =
  | "paladin"
  | "warrior"
  | "mage"
  | "archer"
  | "druid"
  | "bard"
  | "necromancer";
export type EquipmentSlot =
  | "helmet"
  | "chest"
  | "weapon"
  | "boots"
  | "gloves"
  | "pants";
export interface Point {
  x: number;
  y: number;
}
export interface Stats {
  maxHp: number;
  accuracy: number;
  dodge: number;
  agility: number;
  defense: number;
  resistance: number;
  range: number;
  physicalDamage?: number;
  magicDamage?: number;
  damageType: "physical" | "magic";
  damageMultiplier?: number;
}
export type Ability = "basic" | "special" | "ultimate";
export interface Player extends Point {
  comboShield?: number;
  coins?: number;
  rune?: string;
  charm?: Charm;
  boon?: "fury" | "ward" | "might" | "grace" | "bite";
  tonic?: number;
  crossed?: true;
  claimedGearLevel?: number;
  progress?: { xp: number; talents: string[] };
  guardRound?: number;
  effects?: StatusEffect[];
  resource: number;
  id: string;
  name: string;
  classId: ClassId;
  slot: number;
  hp: number;
  stats: Stats;
  battleStats?: {
    damageDealt: number;
    damageTaken: number;
    kills: number;
    healing?: number;
    criticals?: number;
    dodges?: number;
    equipmentFound?: number;
    counters?: number;
    revives?: number;
    wallsBroken?: number;
  };
  consecratedBuff?: {
    // Los guardados previos mantienen su bonificación hasta que venza.
    percent: 15 | 25 | 45 | 75;
    sourcePlayerId: string;
    appliedRound: number;
  };
  inventory: (string | null)[];
  potions: (string | null)[];
  equipment: Record<EquipmentSlot, string | null>;
}
export interface Item {
  gear?: Gear;
  id: string;
  definitionId: string;
  ownerId: string;
  originId?: string;
  name: string;
  slot: EquipmentSlot | null;
  defense: number;
  resistance: number;
  heal: number;
  restoreResource: number;
  physicalDamage?: number;
  magicDamage?: number;
}
export interface Enemy extends Point {
  bound?: { sourceId: string; rounds: number };
  elite?: Elite;
  revived?: true;
  awareness?: Awareness;
  effects?: StatusEffect[];
  id: string;
  archetypeId?: string;
  name: string;
  hp: number;
  maxHp: number;
  defense: number;
  resistance: number;
  accuracy: number;
  dodge: number;
  agility: number;
  range: number;
  movement: number;
}
export interface Event {
  surprise?: true;
  outcome?: "critical" | "dodge";
  path?: Point[];
  hits?: number[];
  id: string;
  kind: string;
  text: string;
  dice?: number[];
  actorId?: string;
  targetId?: string;
  itemId?: string;
  ability?: Ability;
  amount?: number;
  source?: "POTION" | "FOUNTAIN";
}
export interface Chest extends Point {
  id: string;
  opened: boolean;
  itemDefinition: string;
  lootId?: string;
}
export interface Zone extends Point {
  id: string;
  name: string;
  kind: "fountain" | "exit";
}
export interface Interactable extends Point {
  id: string;
  kind: string;
  name: string;
  itemDefinition: string;
  used: boolean;
}
export interface Content {
  enemyVariants: Record<
    string,
    Pick<Enemy, "name"> &
      Partial<
        Pick<Enemy, "defense" | "resistance" | "dodge" | "range" | "movement">
      >
  >;
  roadPrices: Record<"gear" | "potion" | "weapon" | "chest", number>;
  treasureCoins: number;
  forgeEnemies: Enemy[];
  sanctuary: {
    map: Content["map"];
    enemies: Enemy[];
    chests: Chest[];
    interactables: Interactable[];
    zones: Zone[];
  };
  levelGear: Record<ClassId, string[]>;
  treasureVariants: Record<string, string[]>;
  progression: Progression;
  version: string;
  classes: Record<ClassId, Stats>;
  map: {
    minX: number;
    minY: number;
    width: number;
    height: number;
    terrain: readonly string[];
    walls: Point[];
    spawns: Point[];
  };
  enemies: Enemy[];
  finalBoss?: Omit<Enemy, "x" | "y">;
  chestSnake?: Omit<Enemy, "id" | "x" | "y">;
  chests: Chest[];
  interactables: Interactable[];
  zones: Zone[];
  items: Record<
    string,
    {
      name: string;
      slot: EquipmentSlot | null;
      defense: number;
      resistance: number;
      heal: number;
      restoreResource: number;
      physicalDamage?: number;
      magicDamage?: number;
      allowedClasses: ClassId[];
      gear?: Gear;
    }
  >;
  starterItems: Record<ClassId, string[]>;
  legacyClassItems: Record<ClassId, Record<string, string>>;
  resource: {
    max: number;
    initial: number;
    basicGain: number;
    specialCost: number;
    ultimateCost: number;
    specialMultiplier: number;
    ultimateMultiplier: number;
  };
  policies: {
    distance: "manhattan";
    rounding: "floor";
    minimumDamage: number;
    interactConsumesAction: boolean;
    equipConsumesAction: boolean;
    chestLootAfterClearOnly: boolean;
  };
}
export interface Game {
  labNoTraps?: true;
  // Solo se inicializa en el laboratorio. Queda fuera de la partida persistida.
  labDamage?: LabDamage[];
  tactical?: true;
  abyss?: Abyss;
  plan?: BattlePlan;
  roundSummary?: RoundSummary;
  wheel?: Wheel;
  enemySequence?: { counters: string[]; opportunities: string[]; hex: boolean };
  bossIntroUntil?: number;
  trickUntil?: number;
  pausedAt?: number;
  roadStop?: RoadStop;
  dungeon?: Dungeon;
  stage?: 1 | 2 | 3;
  sanctuaryVersion?: 1;
  perceptionVersion?: 1;
  fissure?: { sourceId: string; cells: Point[]; remaining: 1 | 2 };
  mode: "LOCAL" | "ONLINE";
  itemClassRulesVersion: 1;
  potionSlotsVersion: 1;
  paladinShieldVersion: 1;
  animationUntil?: number;
  animationPending?: boolean;
  turnRemainingMs?: number;
  turnDeadlineAt?: number | null;
  pendingAttack?: {
    actorId: string;
    targetId: string;
    targetIds?: string[];
    path?: Point[];
    ability: Ability;
    d20: number;
  } | null;
  id: string;
  code: string;
  revision: number;
  saveSchemaVersion: number;
  rulesVersion: string;
  contentVersion: string;
  status: "LOBBY" | "ACTIVE" | "WON" | "LOST";
  round: number;
  phase: "MOVEMENT" | "ACTION";
  encounterMode?: "EXPLORATION" | "COMBAT";
  movementMode?: "EXPLORATION" | "COMBAT";
  movementSpent?: number;
  activePlayerId: string | null;
  movementRoll: number | null;
  movementLeft: number;
  actionUsed: boolean;
  players: Player[];
  enemies: Enemy[];
  chests: Chest[];
  interactables: Interactable[];
  zones: Zone[];
  items: Record<string, Item>;
  map: {
    minX: number;
    minY: number;
    width: number;
    height: number;
    walls: Point[];
  };
  events: Event[];
  fountainUsed: string[];
}
export type Action =
  | PlanAction
  | TransferAction
  | { type: "REMATCH" }
  | { type: "HOST_DUEL" }
  | { type: "PAUSE" | "RESUME" }
  | { type: "STOP_WHEEL"; frameMs?: number }
  | { type: "ROAD_DEAL"; choice: RoadChoice }
  | { type: "ABYSS_BUY"; service: Abyss["purchases"][number]["service"] }
  | { type: "ABYSS_VOTE"; curse: keyof Abyss["curses"] }
  | { type: "TAKE_CHARM"; kind: Charm["kind"] }
  | { type: "ROAD_VOTE"; accept: boolean }
  | { type: "OPEN_TREASURE"; potion: "potion" | "tonic" | "cleanse" | null }
  | { type: "READY_ROOM" }
  | { type: "READY_ABSENT"; playerId: string }
  | { type: "LEARN_TALENT"; talentId: string }
  | { type: "CLAIM_GEAR"; level: number }
  | { type: "START" | "ROLL_MOVEMENT" | "FINISH_MOVEMENT" | "END_TURN" }
  | { type: "MOVE_STEP"; direction: "UP" | "DOWN" | "LEFT" | "RIGHT" }
  | { type: "ATTACK"; targetId: string; ability?: Ability }
  | { type: "CAST_PALADIN"; ability: "special" | "ultimate" }
  | { type: "ROLL_ATTACK_D6" }
  | { type: "REVIVE"; targetId: string }
  | { type: "INTERACT"; targetId: string }
  | { type: "EQUIP" | "USE_ITEM" | "DISCARD_ITEM"; itemId: string }
  | { type: "UNEQUIP"; slot: EquipmentSlot };
export type Dice = (sides: number) => number;
export function createLab(config: LabConfig, content: Content, dice: Dice) {
  return initLab(config, content, dice, createGame, addPlayer);
}
export function runLab(
  game: Game,
  commands: LabCommands,
  options: LabRolls,
  content: Content,
  dice: Dice,
) {
  return resolveLab(game, commands, options, content, dice, resolve);
}
export function rollDamage(
  dice: Dice,
  defense: number,
  stealth = false,
  power = 1,
) {
  const base = dice(20),
    bonus = stealth ? null : dice(6);
  return {
    amount: damage(base, bonus ?? 1, defense, stealth, power),
    dice: bonus === null ? [base] : [base, bonus],
  };
}
export function effectiveStats(game: Game, player: Player): Stats {
  const stats = { ...player.stats };
  const bonus = equipmentBonuses(game, player);
  for (const key of Object.keys(bonus) as (keyof typeof bonus)[]) {
    if (bonus[key]) stats[key] = (stats[key] ?? 0) + bonus[key];
  }
  if (player.consecratedBuff) {
    const percent = player.consecratedBuff.percent;
    stats.defense += Math.ceil((stats.defense * percent) / 100);
    stats.resistance += Math.ceil((stats.resistance * percent) / 100);
  }
  return stats;
}
export function hitChance(
  attacker: Stats & { hp: number },
  defender: { dodge: number; agility: number },
  range: number,
) {
  const wounds = 20 * Math.max(0, 1 - (2 * attacker.hp) / attacker.maxHp);
  return Math.max(
    10,
    Math.min(
      95,
      85 +
        3 * (attacker.accuracy - evasion(defender)) -
        wounds -
        (attacker.range > 1 ? 8 * Math.max(0, range - 1) : 0),
    ),
  );
}
export function attackPreview(game: Game, player: Player, enemy: Enemy) {
  const stats = effectiveStats(game, player);
  return {
    chance: game.dungeon
      ? aimWindow(player, stats, enemy, focused(game, player))
      : Math.min(
          95,
          Math.round(
            hitChance(
              { ...stats, hp: player.hp },
              enemy,
              distance(player, enemy),
            ),
          ) + (focused(game, player) ? 15 : 0),
        ),
    valid:
      enemy.hp > 0 &&
      distance(player, enemy) <= stats.range &&
      clearPath(game, player, enemy),
  };
}
export function ultimatePreview(game: Game, player: Player, enemy: Enemy) {
  return {
    chance: attackPreview(game, player, enemy).chance,
    ...ultimateTargets(game, player, enemy),
  };
}
export function createGame(id: string, code: string, content: Content): Game {
  return {
    mode: "LOCAL",
    itemClassRulesVersion: 1,
    potionSlotsVersion: 1,
    paladinShieldVersion: 1,
    id,
    code,
    revision: 0,
    saveSchemaVersion: 2,
    rulesVersion: "0.5-demo",
    contentVersion: content.version,
    status: "LOBBY",
    round: 0,
    phase: "MOVEMENT",
    activePlayerId: null,
    movementRoll: null,
    movementLeft: 0,
    actionUsed: false,
    turnRemainingMs: 0,
    turnDeadlineAt: null,
    pendingAttack: null,
    players: [],
    enemies: structuredClone(content.enemies),
    chests: structuredClone(content.chests),
    interactables: structuredClone(content.interactables),
    zones: structuredClone(content.zones),
    items: {},
    map: {
      minX: content.map.minX,
      minY: content.map.minY,
      width: content.map.width,
      height: content.map.height,
      walls: structuredClone(content.map.walls),
    },
    events: [],
    fountainUsed: [],
  };
}
export function addPlayer(
  input: Game,
  id: string,
  name: string,
  classId: ClassId,
  content: Content,
): Game {
  requireRule(
    input.status === "LOBBY",
    "ALREADY_STARTED",
    "La aventura ya comenzó. Recuperá un personaje existente.",
  );
  requireRule(
    Object.hasOwn(content.classes, classId),
    "INVALID_CLASS",
    "Clase no disponible.",
  );
  requireRule(
    input.players.length < partyLimit,
    "LOBBY_FULL",
    "La mesa ya tiene seis viajeros.",
  );
  requireRule(
    !input.players.some((p) => p.id === id),
    "INVALID_PLAYER",
    "Ese viajero ya está en la mesa.",
  );
  requireRule(
    !classBlocked(input.players, classId),
    "CLASS_TAKEN",
    "No quedan plazas para esa clase.",
  );
  return seatPlayer(input, id, name, classId, content);
}

function seatPlayer(
  input: Game,
  id: string,
  name: string,
  classId: ClassId,
  content: Content,
): Game {
  const game = structuredClone(input),
    slot = game.players.length;
  const player: Player = {
    id,
    name,
    classId,
    slot,
    hp: content.classes[classId].maxHp,
    progress: { xp: 0, talents: [] },
    resource: content.resource.initial,
    stats: { ...content.classes[classId] },
    ...(game.dungeon
      ? dungeonSpawn(slot)
      : stageMap(game, content).spawns[slot]),
    inventory: [null, null, null, null],
    potions: [null, null, null, null],
    equipment: {
      helmet: null,
      chest: null,
      weapon: null,
      boots: null,
      gloves: null,
      pants: null,
    },
  };
  game.players.push(player);
  for (const definitionId of content.starterItems[classId])
    giveItem(game, player, `${id}:${definitionId}`, definitionId, content);
  if (game.dungeon) {
    for (const [i, itemId] of player.inventory.entries()) {
      const slot = itemId && game.items[itemId].slot;
      if (slot) {
        player.equipment[slot] = itemId;
        player.inventory[i] = null;
      }
    }
  }
  addEvent(game, "JOIN", `${name} se sentó a la mesa.`);
  game.revision++;
  assertInventory(game, content);
  return game;
}
function requireItemClass(
  content: Content,
  definitionId: string,
  classId: ClassId,
) {
  requireRule(
    canOwnItem(content, definitionId, classId),
    "ITEM_WRONG_CLASS",
    "Ese objeto no pertenece a tu clase.",
  );
}
function giveItem(
  game: Game,
  player: Player,
  id: string,
  definitionId: string,
  content: Content,
) {
  requireItemClass(content, definitionId, player.classId);
  const slots = itemSlots(player, content.items[definitionId].slot);
  const index = freeItemSlot(slots);
  game.items[id] = {
    id,
    definitionId,
    ownerId: player.id,
    ...itemProperties(content, definitionId),
  };
  slots[index] = id;
}
function itemProperties(content: Content, definitionId: string) {
  requireRule(
    Object.hasOwn(content.items, definitionId),
    "UNKNOWN_ITEM",
    "El objeto no está disponible.",
  );
  const { allowedClasses, ...properties } = content.items[definitionId];
  return structuredClone(properties);
}
function passable(game: Game, content: Content, p: Point, exceptId: string) {
  return (
    p.x >= game.map.minX &&
    p.y >= game.map.minY &&
    p.x < game.map.minX + game.map.width &&
    p.y < game.map.minY + game.map.height &&
    (game.dungeon ||
      stageMap(game, content).terrain[p.y - game.map.minY]?.[
        p.x - game.map.minX
      ] === "1") &&
    !game.map.walls.some((w) => same(w, p)) &&
    !game.players.some((a) => a.id !== exceptId && onBoard(a) && same(a, p)) &&
    !game.enemies.some((a) => a.id !== exceptId && a.hp > 0 && same(a, p)) &&
    !game.chests.some((c) => same(c, p))
  );
}
function consumeAction(game: Game) {
  if (game.dungeon?.treasure || game.plan?.step === "position") return;
  requireRule(
    !game.actionUsed,
    "ACTION_USED",
    "Ya usaste la acción de este turno.",
  );
  game.phase = "ACTION";
  game.movementLeft = 0;
  game.actionUsed = true;
}
function safeLoot(game: Game, content: Content) {
  if (game.enemies.some((e) => e.hp > 0)) return;
  for (const chest of game.chests) {
    if (chest.opened) continue;
    chest.opened = true;
    const id = `${game.id}:${chest.id}:loot`;
    chest.lootId = id;
    const player = game.players.find(
      (p) =>
        onBoard(p) &&
        canOwnItem(content, chest.itemDefinition, p.classId) &&
        itemSlots(p, content.items[chest.itemDefinition].slot).includes(null),
    );
    if (player) giveItem(game, player, id, chest.itemDefinition, content);
    else
      game.items[id] = {
        id,
        definitionId: chest.itemDefinition,
        ownerId: "",
        ...itemProperties(content, chest.itemDefinition),
      };
    addEvent(
      game,
      "LOOT",
      player
        ? `${player.name} recibe ${game.items[id].name}.`
        : "Un cofre se abrió. Su botín espera junto al cofre.",
    );
  }
}
function neighbors(p: Point): Point[] {
  return [
    { x: p.x + 1, y: p.y },
    { x: p.x - 1, y: p.y },
    { x: p.x, y: p.y + 1 },
    { x: p.x, y: p.y - 1 },
  ];
}
const pointKey = (p: Point) => `${p.x},${p.y}`;

export function dungeonTurnComplete(game: Game, content: Content) {
  if (
    !game.dungeon ||
    game.dungeon.treasure ||
    game.status !== "ACTIVE" ||
    game.pendingAttack ||
    game.wheel
  )
    return false;
  if (game.actionUsed) return true;
  const p = game.players.find((member) => member.id === game.activePlayerId);
  if (!p) return false;
  if (
    game.phase === "MOVEMENT" &&
    (game.movementRoll === null ||
      (game.movementLeft > 0 &&
        neighbors(p).some((cell) => passable(game, content, cell, p.id))))
  )
    return false;
  // Una poción, una pieza para cambiar o un auxilio siguen siendo acciones.
  if (
    p.potions.some(Boolean) ||
    p.inventory.some(Boolean) ||
    Object.values(p.equipment).some(Boolean)
  )
    return false;
  if (p.classId === "paladin" && p.resource >= content.resource.specialCost)
    return false;
  if (
    game.enemies.some(
      (e) =>
        attackPreview(game, p, e).valid ||
        (p.resource >= content.resource.ultimateCost &&
          ultimatePreview(game, p, e).valid),
    )
  )
    return false;
  return !game.players.some(
    (ally) =>
      ally.hp === 0 &&
      !ally.crossed &&
      distance(p, ally) <= 1 &&
      [ally, ...neighbors(p)].some((cell) =>
        passable(game, content, cell, ally.id),
      ),
  );
}

function reviveAlly(
  game: Game,
  content: Content,
  player: Player,
  targetId: string,
) {
  requireRule(
    game.dungeon && !game.dungeon.treasure,
    "WRONG_PHASE",
    "Solo podés auxiliar durante un combate de la expedición.",
  );
  const ally = game.players.find((p) => p.id === targetId);
  requireRule(
    ally && ally !== player && !ally.crossed && ally.hp === 0,
    "INVALID_TARGET",
    "Elegí a un compañero caído.",
  );
  requireRule(
    distance(player, ally) <= 1,
    "OUT_OF_RANGE",
    "Acercate a la casilla del compañero o a una contigua, sin diagonales.",
  );
  // Un caído no bloquea el paso. Si alguien ocupa su casilla, se levanta
  // junto a quien lo auxilia, en el mismo orden que la búsqueda de caminos.
  const destination = [ally, ...neighbors(player)].find((point) =>
    passable(game, content, point, ally.id),
  );
  requireRule(
    destination,
    "NO_REVIVE_SPACE",
    "Necesitás una casilla libre a tu lado para levantar al compañero.",
  );
  consumeAction(game);
  ally.x = destination.x;
  ally.y = destination.y;
  ally.hp = Math.ceil((ally.stats.maxHp * 30) / 100);
  delete ally.effects;
  addEvent(
    game,
    "REVIVE",
    `${player.name} revive a ${ally.name} con ${ally.hp} PV.`,
    undefined,
    { actorId: player.id, targetId: ally.id, amount: ally.hp },
  );
}

function bossPosition(game: Game, content: Content, player: Player) {
  // Start on the player's side of the pillar, even if the pillar is on a wall.
  const queue: Point[] = [player];
  const visited = new Set([pointKey(player)]);
  const reserved = new Set(
    [...game.interactables, ...game.zones, ...game.players].map(pointKey),
  );
  for (let head = 0; head < queue.length; head++) {
    for (const point of neighbors(queue[head])) {
      const key = pointKey(point);
      if (visited.has(key) || !passable(game, content, point, "")) continue;
      if (!reserved.has(key)) return point;
      visited.add(key);
      queue.push(point);
    }
  }
}

function activatePillar(
  game: Game,
  content: Content,
  player: Player,
  pillar: Interactable,
) {
  consumeAction(game);
  pillar.used = true;
  const pillars = game.interactables.filter((entry) => entry.kind === "pillar");
  const active = pillars.filter((entry) => entry.used).length;
  addEvent(
    game,
    "PILLAR",
    `${player.name} activa ${pillar.name}. Pilares: ${active}/${pillars.length}.`,
    undefined,
    { actorId: player.id, targetId: pillar.id },
  );
  if (active !== pillars.length) return;
  const boss = content.finalBoss;
  requireRule(boss, "NO_BOSS", "Falta el jefe de esta expedición.");
  if (game.enemies.some((enemy) => enemy.id === boss.id)) return;
  const position = bossPosition(game, content, player);
  requireRule(
    position,
    "NO_SPAWN_SPACE",
    "Despejá un espacio junto al pilar para invocar al jefe.",
  );
  spawnThreat(game, { ...boss, ...position }, player);
  addEvent(
    game,
    "BOSS_SUMMONED",
    `¡Aparece el ${boss.name} junto a ${pillar.name}!`,
    undefined,
    { actorId: player.id, targetId: boss.id },
  );
}

function spawnThreat(game: Game, enemy: Enemy, player: Player) {
  game.enemies.push(enemy);
  if (game.perceptionVersion) {
    enemy.awareness = { facing: "N" };
    observe(game, { actor: player, targets: [enemy] });
  }
}

// Search attack positions, not the occupied target tile. Breadth-first search
// may temporarily increase distance to get around walls or another actor.
function enemyRoute(game: Game, content: Content, enemy: Enemy) {
  const forcedId = findEffect(enemy, "taunt")?.sourceId;
  const known = game.perceptionVersion
    ? visibleHeroes(game, enemy)
    : game.players;
  const forced = known.find((p) => p.id === forcedId && p.hp > 0);
  const targets = known
    .filter((p) => onBoard(p) && (!forced || p === forced))
    .sort((a, b) => a.slot - b.slot);
  const trail = targets.length === 0 ? enemy.awareness?.memory : undefined;
  if (!targets.length && !trail) return null;
  const blocked = new Set(
    [
      ...game.map.walls,
      ...game.chests,
      ...game.players.filter(onBoard),
      ...game.enemies.filter((e) => e.hp > 0 && e.id !== enemy.id),
    ].map(pointKey),
  );
  const score = game.dungeon?.formation
    ? tacticalScore(game, enemy, targets, effectiveStats)
    : undefined;
  const queue: {
    point: Point;
    parent: number;
    depth: number;
    exposed: boolean;
  }[] = [{ point: enemy, parent: -1, depth: 0, exposed: false }];
  let best:
    | { head: number; target: Player | undefined; score: number }
    | undefined;
  const visited = new Set([pointKey(enemy)]);
  for (let head = 0; head < queue.length; head++) {
    const node = queue[head];
    for (const target of targets) {
      if (
        distance(node.point, target) > enemy.range ||
        !clearPath(game, node.point, target)
      )
        continue;
      const value = score?.(node.point, node.depth, node.exposed, target) ?? 0;
      if (!best || value > best.score) best = { head, target, score: value };
    }
    if (!score && best) break;
    if (
      trail &&
      (same(node.point, trail) ||
        (blocked.has(pointKey(trail)) && distance(node.point, trail) === 1))
    ) {
      best = { head, target: undefined, score: 0 };
      break;
    }
    const options = neighbors(node.point);
    const exposed = (point: Point) =>
      !!game.fissure?.cells.some((p) => same(p, point));
    if (
      score &&
      game.fissure &&
      game.dungeon?.challenge &&
      game.dungeon.challenge !== "normal" &&
      game.dungeon.challenge !== "historia"
    )
      options.sort((a, b) => Number(exposed(a)) - Number(exposed(b)));
    for (const point of options) {
      const key = pointKey(point);
      if (
        visited.has(key) ||
        blocked.has(key) ||
        point.x < game.map.minX ||
        point.y < game.map.minY ||
        point.x >= game.map.minX + game.map.width ||
        point.y >= game.map.minY + game.map.height ||
        (!game.dungeon &&
          stageMap(game, content).terrain[point.y - game.map.minY]?.[
            point.x - game.map.minX
          ] !== "1")
      )
        continue;
      visited.add(key);
      queue.push({
        point,
        parent: head,
        depth: node.depth + 1,
        exposed: node.exposed || (!!score && exposed(point)),
      });
    }
  }
  if (!best) return null;
  const path: Point[] = [];
  for (
    let cursor = best.head;
    queue[cursor].parent !== -1;
    cursor = queue[cursor].parent
  )
    path.push(queue[cursor].point);
  return { target: best.target, trail, path: path.reverse() };
}

export function battlefield(game: Game, content: Content) {
  return inspectField(game, (enemy) => enemyRoute(game, content, enemy));
}

function updateEncounter(game: Game, newTurn = false) {
  observe(game);
  const combat = game.dungeon
    ? true
    : game.perceptionVersion
      ? !isStealth(game)
      : game.enemies.some(
          (enemy) =>
            enemy.hp > 0 &&
            game.players.some(
              (player) => onBoard(player) && distance(enemy, player) <= 7,
            ),
        );
  const mode = combat ? "COMBAT" : "EXPLORATION";
  const previous = game.encounterMode;
  game.encounterMode = mode;
  if (newTurn) {
    game.movementSpent = 0;
    game.movementMode = mode;
    game.movementLeft = mode === "EXPLORATION" ? 6 : 0;
  } else if (game.phase === "MOVEMENT" && !game.actionUsed) {
    const spent = spentSteps(game);
    game.movementSpent = spent;
    if (mode === "EXPLORATION") {
      game.movementMode = "EXPLORATION";
      game.movementLeft = Math.max(0, 6 - spent);
    } else if (game.movementMode === "EXPLORATION") {
      game.movementLeft = Math.min(game.movementLeft, Math.max(0, 4 - spent));
    }
  }
  const actor = game.players.find((p) => p.id === game.activePlayerId);
  if (actor && findEffect(actor, "root")) {
    game.movementLeft = 0;
    game.phase = "ACTION";
  }
  if (previous && previous !== mode)
    addEvent(
      game,
      "ENCOUNTER",
      mode === "EXPLORATION"
        ? "Exploración: seis movimientos por turno sin tirar el dado."
        : game.perceptionVersion
          ? "¡Alerta! El grupo perdió el sigilo."
          : "Hay enemigos cerca: comienza el combate.",
    );
}

function openChest(
  game: Game,
  player: Player,
  chest: Chest,
  content: Content,
  dice: Dice,
) {
  const weapons = Object.keys(content.items).filter(
    (id) =>
      !id.startsWith("treasure-") &&
      content.items[id].slot === "weapon" &&
      canOwnItem(content, id, player.classId),
  );
  const rare = weapons.find((id) => content.items[id].gear?.rarity === "rare");
  const epic = weapons.find((id) => content.items[id].gear?.rarity === "epic");
  const legendary = weapons.find(
    (id) => content.items[id].gear?.rarity === "legendary",
  );
  const potions = Object.keys(content.items).filter(
    (id) =>
      id === "potion" &&
      content.items[id].slot === null &&
      (content.items[id].heal > 0 || content.items[id].restoreResource > 0) &&
      canOwnItem(content, id, player.classId),
  );
  requireRule(
    content.chestSnake && rare && epic && legendary && potions.length,
    "CHEST_CONTENT_UNAVAILABLE",
    "El contenido del cofre no está disponible.",
  );
  // Validate every possible outcome before drawing so an impossible spawn
  // cannot let a caller retry the random choice until receiving an item.
  let snakePosition: Point | undefined;
  let nearest = Infinity;
  for (let y = game.map.minY; y < game.map.minY + game.map.height; y++) {
    for (let x = game.map.minX; x < game.map.minX + game.map.width; x++) {
      const point = { x, y };
      const steps = distance(chest, point);
      if (steps < nearest && passable(game, content, point, "")) {
        snakePosition = point;
        nearest = steps;
      }
    }
  }
  requireRule(
    snakePosition,
    "NO_SPAWN_SPACE",
    "No hay espacio para resolver el cofre.",
  );
  consumeAction(game);
  const outcome = dice(3);
  chest.opened = true;
  if (outcome === 3) {
    spawnThreat(
      game,
      {
        ...content.chestSnake,
        ...snakePosition,
        id: `${game.id}:${chest.id}:snake`,
      },
      player,
    );
    addEvent(
      game,
      "CHEST",
      `${player.name} abre el cofre y aparece una serpiente.`,
      undefined,
      { actorId: player.id, targetId: chest.id },
    );
    return;
  }
  let definitionId: string;
  if (outcome === 1) {
    const roll = dice(100);
    definitionId = roll <= 65 ? rare : roll <= 90 ? epic : legendary;
  } else {
    definitionId =
      potions.length === 1 ? potions[0] : potions[dice(potions.length) - 1];
  }
  chest.itemDefinition = definitionId;
  const id = `${game.id}:${chest.id}:loot`;
  chest.lootId = id;
  if (itemSlots(player, content.items[definitionId].slot).includes(null)) {
    giveItem(game, player, id, definitionId, content);
    addEvent(
      game,
      "LOOT",
      `${player.name} recibe ${game.items[id].name}.`,
      undefined,
      { actorId: player.id, targetId: chest.id },
    );
  } else {
    game.items[id] = {
      id,
      definitionId,
      ownerId: "",
      ...itemProperties(content, definitionId),
    };
    addEvent(
      game,
      "LOOT",
      "El botín espera junto al cofre: no hay espacio disponible.",
      undefined,
      { actorId: player.id, targetId: chest.id },
    );
  }
}
function beginAttack(
  game: Game,
  content: Content,
  player: Player,
  attack: NonNullable<Game["pendingAttack"]>,
  label: string,
  dice: Dice,
  timedHit?: boolean,
  chance?: number,
) {
  const targets = (attack.targetIds ?? [attack.targetId]).map(
    (id) => game.enemies.find((e) => e.id === id)!,
  );
  const surprise = isStealth(game);
  observe(game, { actor: player, targets });
  if (timedHit !== undefined) {
    const d6 = dice(6);
    if (!timedHit) {
      if (game.labDamage) {
        const target = targets.find((e) => e.id === attack.targetId)!;
        recordImpact(game, target, 0, 0, {
          kind: "Fallo",
          actorId: player.id,
          ability: attack.ability,
          d20: attack.d20,
          d6,
          chance,
        });
      }
      addEvent(
        game,
        "ATTACK_MISS_ROLL",
        player.name + " falla " + label + ". Se consumen la acción y su costo.",
        [attack.d20, d6],
        {
          actorId: player.id,
          targetId: attack.targetId,
          ability: attack.ability,
          amount: 0,
        },
      );
      return;
    }
    resolveHits(game, content, player, targets, attack, d6, true, chance);
    safeLoot(game, content);
    return;
  }
  if (surprise) {
    resolveHits(game, content, player, targets, attack, null);
    safeLoot(game, content);
    return;
  }
  game.pendingAttack = attack;
  addEvent(
    game,
    "ATTACK_D20",
    `${player.name} tira D20 para ${label}: ${attack.d20}. Ahora debe tirar D6.`,
    [attack.d20],
    { actorId: player.id, targetId: attack.targetId, ability: attack.ability },
  );
}

function enemyTurn(
  game: Game,
  content: Content,
  enemy: Enemy,
  dice: Dice,
  counters: Set<string>,
  opportunities: Set<string>,
  damageBonus: number,
  now?: number,
) {
  const burn = findEffect(enemy, "blaze") ?? findEffect(enemy, "burn");
  if (burn) {
    const source = game.players.find((p) => p.id === burn.sourceId);
    statusDamage(
      game,
      enemy,
      "Quemadura",
      damageEnemy(source, enemy, burn.kind === "blaze" ? 6 : 3, game, {
        kind: "Quemadura",
      }),
    );
    if (!enemy.hp) return;
  }
  if (raiseMinion(game, enemy)) return;
  const route = enemyRoute(game, content, enemy);
  if (!route) return;
  const { target, trail, path } = route;
  const steps = Math.min(enemySteps(enemy), path.length);
  const bleed = findEffect(enemy, "bleed");
  const source = bleed && game.players.find((p) => p.id === bleed.sourceId);
  let bloodLoss = 0;
  const fissure = game.fissure;
  let scorched = false;
  for (let i = 0; i < steps && enemy.hp > 0; i++) {
    // El espectro se materializa únicamente en el destino del salto.
    if (enemy.archetypeId === "moon-specter" && i < steps - 1) continue;
    const wasInside = fissure?.cells.some((p) => same(p, enemy));
    const from = { x: enemy.x, y: enemy.y };
    face(enemy, path[i]);
    enemy.x = path[i].x;
    enemy.y = path[i].y;
    if (bleed)
      bloodLoss += damageEnemy(source, enemy, 2, game, { kind: "Sangrado" });
    if (
      enemy.hp &&
      fissure &&
      !scorched &&
      !wasInside &&
      fissure.cells.some((p) => same(p, enemy))
    ) {
      const caster = game.players.find((p) => p.id === fissure.sourceId);
      const extra = caster ? talentBonus(caster, content, "fissure") : 0;
      statusDamage(
        game,
        enemy,
        "Fisura",
        damageEnemy(caster, enemy, 3 + extra, game, { kind: "Fisura" }),
      );
      scorched = true;
    }
    intercept(game, enemy, from, opportunities);
  }
  if (bloodLoss) statusDamage(game, enemy, "Sangrado", bloodLoss);
  if (!enemy.hp || findEffect(enemy, "stun")) return;
  if (trail) face(enemy, trail);
  if (!target) return;
  face(enemy, target);
  if (
    (!game.perceptionVersion || canSee(game, enemy, target)) &&
    distance(enemy, target) <= enemy.range &&
    clearPath(game, enemy, target)
  ) {
    if (now !== undefined) {
      const strong = strongAttack(enemy);
      openWheel(
        game,
        "dodge",
        target,
        enemy,
        strong ? "ultimate" : "basic",
        dodgeWindow(target, effectiveStats(game, target), enemy, strong),
        now,
        dice,
        counters,
      );
      return;
    }
    enemyHit(game, content, enemy, target, dice, counters, damageBonus);
  }
}

function enemyHit(
  game: Game,
  content: Content,
  enemy: Enemy,
  target: Player,
  dice: Dice,
  counters: Set<string>,
  damageBonus: number,
  reaction?: WheelResult,
  wheelChance?: number,
) {
  const evaded = reaction === undefined ? undefined : reaction !== "miss";
  const species = enemy.archetypeId ?? enemy.id;
  const magic = magicAttack(game, enemy);
  const defense = effectiveStats(game, target),
    chance = hitChance(
      { ...enemy, damageType: magic ? "magic" : "physical" },
      defense,
      distance(enemy, target),
    );
  const strong = evaded !== undefined && strongAttack(enemy);
  const fury = strong ? furyBonus(game) : 0;
  const roll = evaded === undefined ? dice(100) : 0;
  if (evaded === undefined ? roll <= chance : !evaded) {
    const support = supportBonus(game, enemy);
    const flank = flankBonus(game, enemy, target);
    const cover = coverPenalty(game, enemy, target);
    if (cover)
      addEvent(game, "TACTICS", target.name + " · Cobertura −3", undefined, {
        actorId: enemy.id,
        targetId: target.id,
        ability: strong ? "ultimate" : "basic",
      });
    const mitigation = magic ? defense.resistance : defense.defense;
    const flat =
      damageBonus +
      support +
      flank +
      rageBonus(enemy) +
      (strong ? 6 + fury : evaded === false ? 2 : 0) -
      cover;
    const result = rollDamage(dice, mitigation - flat);
    if (strong) result.amount = Math.max(6 + fury, result.amount);
    const base = result.amount;
    result.amount = incomingStrike(game, target, result.amount);
    if (
      target.charm?.kind === "bastion" &&
      game.plan?.moves.some((m) => m.playerId === target.id && !m.moved)
    ) {
      const blocked = Math.min(3, result.amount);
      result.amount -= blocked;
      if (blocked)
        addEvent(
          game,
          "TACTICS",
          target.name + " · Escudo de piedra −" + blocked,
          undefined,
          { actorId: enemy.id, targetId: target.id },
        );
    }
    const protection =
      interceptHit(game, target, result.amount) ??
      guardFor(game, target, result.amount, content.resource.max);
    const incoming = result.amount - (protection?.share ?? 0);
    const amount = Math.max(0, incoming - (target.comboShield ?? 0));
    const critical = isCritical(result.dice[1], amount);
    const lostHp = damagePlayer(
      target,
      incoming,
      game,
      game.labDamage
        ? {
            kind: magic ? "Golpe mágico" : "Golpe físico",
            actorId: enemy.id,
            ability: strong ? "ultimate" : "basic",
            defense: mitigation,
            flat,
            critical,
            d20: result.dice[0],
            d6: result.dice[1],
            chance: wheelChance,
            note:
              [
                strong && "Mínimo " + (6 + fury),
                support && "Apoyo +" + support,
                flank && "Flanqueo +" + flank,
                cover && "Cobertura −3",
                result.amount > base &&
                  "Vulnerabilidad +" + (result.amount - base),
                protection && "Desvío −" + protection.share,
              ]
                .filter(Boolean)
                .join(" · ") || undefined,
          }
        : undefined,
    );
    let drained = lostHp;
    if (game.dungeon && amount === 0)
      addEvent(
        game,
        "BLOCK",
        `${target.name} bloquea el golpe de ${enemy.name}.`,
        undefined,
        { actorId: enemy.id, targetId: target.id, amount: 0 },
      );
    if (
      species === "snake" &&
      lostHp &&
      target.hp &&
      applyEffect(target, "poison", enemy.id)
    )
      addEvent(
        game,
        "STATUS_APPLIED",
        `${target.name} sufre envenenamiento.`,
        undefined,
        { targetId: target.id },
      );
    if (protection) {
      const { guard, share } = protection;
      drained += damagePlayer(guard, share, game, {
        actorId: enemy.id,
        kind: "Daño desviado",
        note: "Protege a " + target.name,
      });
      addEvent(
        game,
        "GUARD",
        `${guard.name} absorbe ${share} de daño por ${target.name}.`,
        undefined,
        { actorId: guard.id, targetId: target.id, amount: share },
      );
    }
    addEvent(
      game,
      "ENEMY",
      `${critical ? "¡Crítico! " : ""}${enemy.name}${strong ? " · Golpe devastador" : ""} inflige ${amount}${magic ? " de daño mágico" : ""} a ${target.name}.` +
        (support ? ` Apoyo +${support}.` : "") +
        (flank ? " Flanqueo +2." : ""),
      result.dice,
      {
        actorId: enemy.id,
        targetId: target.id,
        amount,
        ...(critical && { outcome: "critical" }),
        ability: strong ? "ultimate" : "basic",
      },
    );
    drainLife(game, enemy, drained);
    moonImpact(game, enemy, target, amount, (x, y) =>
      passable(game, content, { x, y }, target.id),
    );
  } else {
    const dodge = evaded ?? dodged(roll, chance, defense);
    if (game.labDamage)
      recordImpact(game, target, 0, 0, {
        kind: dodge ? "Esquiva" : "Fallo",
        actorId: enemy.id,
        ability: strong ? "ultimate" : "basic",
        chance: wheelChance,
      });
    addEvent(
      game,
      "MISS",
      dodge
        ? `${target.name} esquiva el ataque de ${enemy.name}.`
        : `${enemy.name} falla su ataque.`,
      undefined,
      {
        actorId: enemy.id,
        targetId: target.id,
        ...(dodge && { outcome: "dodge" }),
        amount: 0,
        ability: strong ? "ultimate" : "basic",
      },
    );
    if (dodge && target.charm?.kind === "moon") {
      const amount = Math.min(50, content.resource.max - target.resource);
      if (amount > 0) {
        target.resource += amount;
        addEvent(
          game,
          "RESOURCE",
          target.name + " · Luna hueca +" + amount + " de recurso.",
          undefined,
          { actorId: target.id, targetId: target.id, amount },
        );
      }
    }
    if (dodge && (reaction === undefined || reaction === "blue"))
      counterattack(
        game,
        target,
        enemy,
        counters,
        equipmentDamage(game, target) + talentBonus(target, content, "counter"),
      );
  }
}
type Reaction = { wheel: Wheel; outcome: WheelResult };
function endOnCasualty(game: Game) {
  if (!suddenDeath(game)) return false;
  const fallen = game.players.find((p) => p.hp === 0);
  if (!fallen) return false;
  if (game.status === "ACTIVE") {
    game.status = "LOST";
    game.activePlayerId = null;
    game.pendingAttack = null;
    game.movementLeft = 0;
    game.turnRemainingMs = 0;
    game.turnDeadlineAt = null;
    delete game.wheel;
    delete game.enemySequence;
    addEvent(
      game,
      "LOST",
      fallen.name + " cayó. Una sola baja pone fin a la expedición.",
      undefined,
      { targetId: fallen.id },
    );
  }
  return true;
}
function enemyPhase(
  game: Game,
  content: Content,
  dice: Dice,
  now?: number,
  reaction?: Reaction,
) {
  // Al continuar, el enemigo de la ruleta ya se movió y los peligros ya se aplicaron.
  const seq = game.enemySequence;
  delete game.enemySequence;
  const counters = new Set(seq?.counters),
    opportunities = new Set(seq?.opportunities);
  if (!seq) {
    if (spiritPhase(game, content)) safeLoot(game, content);
    if (endOnCasualty(game) || roomBossFallen(game)) return;
    resolveHazards(game);
  }
  if (endOnCasualty(game)) return;
  if (game.dungeon && !game.players.some(onBoard)) return;
  const hex = seq ? seq.hex : !!castRoyalHex(game);
  const king = game.enemies.find((e) => e.id === "final-boss");
  // Los soportes actúan al final. Su aturdimiento cubre toda la tanda de
  // ataques y el orden no depende de bajas ni de pausas entre ruletas.
  const order = enemyOrder(game);
  const start = reaction
    ? order.findIndex((e) => e.id === reaction.wheel.enemyId)
    : 0;
  for (const enemy of order.slice(start)) {
    if (!enemy.hp) continue;
    const searching =
      game.perceptionVersion && !visibleHeroes(game, enemy).length;
    const damageBonus =
      dungeonAttackBonus(game, enemy) +
      (hex && king?.hp && king !== enemy ? 2 : 0);
    if (reaction && enemy.id === reaction.wheel.enemyId) {
      const target = game.players.find(
        (p) => p.id === reaction.wheel.playerId,
      )!;
      enemyHit(
        game,
        content,
        enemy,
        target,
        dice,
        counters,
        damageBonus,
        reaction.outcome,
        reaction.wheel.chance,
      );
    } else {
      enemyTurn(
        game,
        content,
        enemy,
        dice,
        counters,
        opportunities,
        damageBonus,
        now,
      );
    }
    if (!enemy.hp && roomBossFallen(game)) return;
    if (!enemy.hp) detonateElite(game, enemy);
    if (endOnCasualty(game)) return;
    if (game.wheel) {
      game.enemySequence = {
        counters: [...counters],
        opportunities: [...opportunities],
        hex,
      };
      game.activePlayerId = game.wheel.playerId;
      game.actionUsed = true;
      game.phase = "ACTION";
      game.movementLeft = 0;
      return;
    }
    if (searching) ageMemory(enemy);
    expireEnemyEffects(game, enemy);
    if (!enemy.hp) safeLoot(game, content);
    if (!game.dungeon && !enemy.hp && enemy.archetypeId === "selene") break;
  }
  if (game.fissure) {
    if (game.fissure.remaining === 1) delete game.fissure;
    else game.fissure.remaining = 1;
  }
}
function endTurn(
  game: Game,
  content: Content,
  dice: Dice,
  previous: Game,
  now?: number,
  reaction?: Reaction,
) {
  if (roomBossFallen(game) && game.players.some(onBoard)) return;
  const current = game.players.find((p) => p.id === game.activePlayerId)!;
  if (!reaction) {
    const poison = findEffect(current, "poison");
    if (poison && !current.crossed) {
      statusDamage(
        game,
        current,
        "Veneno",
        damagePlayer(current, poison.remaining === 2 ? 2 : 4, game, {
          kind: "Veneno",
          actorId: poison.sourceId,
        }),
      );
    }
    if (endOnCasualty(game)) return;
    finishComboWindow(game, current);
    expireEffects(current);
    if (current.tonic && --current.tonic === 0) delete current.tonic;
  }
  let next = reaction
    ? undefined
    : game.players.find((p) => p.slot > current.slot && onBoard(p));
  if (!next) {
    if (game.players.some(onBoard))
      enemyPhase(game, content, dice, now, reaction);
    if (game.wheel || game.status === "LOST") return;
    if (roomBossFallen(game) && game.players.some(onBoard)) return;
    game.round++;
    if (
      !game.players.some(onBoard) &&
      game.players.some((p) => p.crossed && p.hp > 0)
    ) {
      awardProgress(previous, game, content);
      enableSanctuary(game, content);
    }
    next = game.players.find(onBoard);
  }
  if (!next) {
    game.status = "LOST";
    game.activePlayerId = null;
    addEvent(
      game,
      "LOST",
      "La expedición ha caído. El umbral guarda sus secretos.",
    );
    return;
  }
  game.activePlayerId = next.id;
  for (const member of game.players) {
    if (
      member.consecratedBuff &&
      member.consecratedBuff.appliedRound < game.round &&
      (member.consecratedBuff.sourcePlayerId === next.id ||
        !game.players.some(
          (candidate) =>
            candidate.id === member.consecratedBuff?.sourcePlayerId &&
            candidate.hp > 0,
        ))
    )
      delete member.consecratedBuff;
  }
  game.phase = "MOVEMENT";
  game.movementRoll = null;
  game.movementLeft = 0;
  game.actionUsed = false;
  updateEncounter(game, true);
  addEvent(game, "TURN", `Es el turno de ${next.name}.`);
}
export function validateCombat(game: Game, content: Content) {
  validateSpirits(game);
  validatePlan(game, content);
  validateRoundData(game);
  validatePause(game);
  validateWheel(game, effectiveStats);
  const w = game.wheel;
  if (!w) return;
  const actor = game.players.find((p) => p.id === w.playerId)!;
  const enemy = game.enemies.find((e) => e.id === w.enemyId)!;
  const check = (ok: boolean) =>
    requireRule(
      ok,
      "INCOMPATIBLE_SAVE",
      "El duelo guardado no corresponde al combate.",
    );
  if (w.kind === "dodge") {
    check(
      distance(actor, enemy) <= enemy.range && clearPath(game, enemy, actor),
    );
    return;
  }
  const cost =
    w.ability === "basic"
      ? 0
      : w.ability === "special"
        ? content.resource.specialCost
        : content.resource.ultimateCost;
  const preview = attackPreview(game, actor, enemy);
  const chance = legacyAttack(w, game.dungeon!.room)
    ? aimWindow(
        actor,
        effectiveStats(game, actor),
        enemy,
        focused(game, actor),
        true,
      )
    : preview.chance;
  check(actor.resource >= cost && chance === w.chance);
  if (actor.classId === "paladin" && w.ability !== "basic") {
    check(
      w.ability === "ultimate" &&
        game.enemies.find(
          (e) =>
            e.hp &&
            Math.max(Math.abs(e.x - actor.x), Math.abs(e.y - actor.y)) === 1,
        ) === enemy,
    );
  } else
    check(
      w.ability === "ultimate"
        ? ultimatePreview(game, actor, enemy).valid
        : preview.valid,
    );
}
export function resolve(
  input: Game,
  actorId: string | null,
  intent: Action,
  content: Content,
  dice: Dice,
  now?: number,
): Game {
  validateCombat(input, content);
  assertInventory(input, content);
  assertPerception(input);
  const plan = input.plan;
  if (
    intent.type === "PLAN_MOVE" ||
    intent.type === "PLAN_ATTACK" ||
    intent.type === "ADVANCE_PLAN"
  ) {
    requireRule(
      plan && !input.wheel && input.pausedAt === undefined,
      "WRONG_PHASE",
      "La ronda no admite órdenes ahora.",
    );
    if (plan.step !== "resolve") {
      const next = commitPlan(input, actorId, intent, content);
      advanceQuest(input, next);
      trackRound(input, next);
      return next;
    }
    requireRule(
      intent.type === "ADVANCE_PLAN" && actorId === null && now !== undefined,
      "FORBIDDEN",
      "La resolución es automática.",
    );
    actorId = input.activePlayerId;
    intent = nextOrder(input, content);
  } else if (
    plan &&
    intent.type !== "PAUSE" &&
    intent.type !== "RESUME" &&
    intent.type !== "STOP_WHEEL"
  ) {
    requireRule(
      plan.step === "position" &&
        !plan.moves.some((m) => m.playerId === actorId) &&
        ["USE_ITEM", "EQUIP", "UNEQUIP", "DISCARD_ITEM"].includes(intent.type),
      "WRONG_PHASE",
      "Confirmá tu orden desde la etapa actual.",
    );
    if (intent.type === "USE_ITEM")
      requireRule(
        actorId && !plan.usedPotions.includes(actorId),
        "ACTION_USED",
        "Ya usaste una poción esta ronda.",
      );
  }
  const next = resolveAction(input, actorId, intent, content, dice, now);
  if (next.tactical) {
    if (next.status !== "ACTIVE" || next.dungeon?.treasure) delete next.plan;
    else if (!plan) {
      beginPlan(next, dice);
      if (input.status === "LOBBY" || input.dungeon?.treasure)
        startQuest(next, suddenDeath(next));
    } else if (input.round !== next.round) restartPlan(next);
    else if (intent.type === "USE_ITEM") next.plan!.usedPotions.push(actorId!);
    trackRound(input, next);
  }
  return next;
}

function openTreasure(
  game: Game,
  player: Player,
  potion: Extract<Action, { type: "OPEN_TREASURE" }>["potion"],
  content: Content,
  dice: Dice,
) {
  const d = game.dungeon!;
  requireRule(
    !d.claimed.includes(player.id),
    "ALREADY_CLAIMED",
    "Ya abriste tu cofre.",
  );
  const slot = treasureSlot(game);
  const id = `${player.id}:treasure:${game.stage}:${d.room}`;
  const previous = player.equipment[slot];
  // Nunca descartar un objeto del ausente para hacer sitio al nuevo.
  const full =
    !!previous &&
    !player.inventory.includes(null) &&
    d.absent?.includes(player.id);
  const free = previous && !full ? freeItemSlot(player.inventory) : undefined;
  if (potion !== null) {
    requireRule(
      ["potion", "tonic", "cleanse"].includes(potion),
      "UNKNOWN_ITEM",
      "Poción inválida.",
    );
    giveItem(game, player, id + ":potion", potion, content);
  }
  const definition = rollTreasure(game, player, content, dice);
  const prize = {
    ...itemProperties(content, definition),
    definitionId: definition,
    id,
    ownerId: player.id,
  };
  d.claimed.push(player.id);
  if (game.roadStop) offerCouncil(game, stopIndex(game.roadStop), prize);
  player.coins = Math.min(50, (player.coins ?? 0) + content.treasureCoins);
  if (full) {
    addEvent(
      game,
      "CHEST_COINS",
      player.name + " conserva su equipo y cobra las monedas. Bolsa llena.",
      undefined,
      { actorId: player.id },
    );
    return;
  }
  if (free !== undefined) player.inventory[free] = previous;
  game.items[id] = prize;
  player.equipment[slot] = id;
  addEvent(
    game,
    "CHEST_OPEN",
    player.name + " equipa " + prize.name + ".",
    undefined,
    { actorId: player.id, targetId: id },
  );
}

function resolveAction(
  input: Game,
  actorId: string | null,
  intent: Action,
  content: Content,
  dice: Dice,
  now?: number,
): Game {
  if (intent.type === "REMATCH") {
    requireRule(
      actorId === null,
      "FORBIDDEN",
      "Solo la mesa puede pedir revancha.",
    );
    requireRule(
      input.dungeon && (input.status === "WON" || input.status === "LOST"),
      "WRONG_PHASE",
      "Primero debe terminar la expedición.",
    );
    let next = createGame(input.id, input.code, content);
    if (input.tactical) next.tactical = true;
    next.mode = input.mode;
    enableDungeon(next, content, 1, input.dungeon.challenge);
    if (input.abyss) enableAbyss(next);
    // Las sesiones y el historial durable siguen perteneciendo a esta mesa.
    // No se vuelven a reservar las clases de un grupo antiguo.
    for (const p of input.players)
      next = seatPlayer(next, p.id, p.name, p.classId, content);
    next.events = [];
    next.revision = input.revision;
    addEvent(
      next,
      "REMATCH",
      input.abyss
        ? "La compañía regresa a la boca del Abismo."
        : "La compañía vuelve a reunirse en el patio.",
    );
    next.revision++;
    return next;
  }
  const game = structuredClone(input);
  const timing = game.dungeon ? now : undefined;
  if (intent.type === "HOST_DUEL") {
    requireRule(
      actorId === null,
      "FORBIDDEN",
      "Solo la mesa puede aceptar el desafío.",
    );
    beginFinale(game, content, dice);
    assignBossVariant(game, dice);
    game.revision++;
    return game;
  }
  if (intent.type === "PAUSE" || intent.type === "RESUME") {
    changePause(game, actorId, intent.type, now);
    game.revision++;
    return game;
  }
  requireRule(
    game.pausedAt === undefined,
    "PAUSED",
    "La partida está en pausa.",
  );
  requireRule(
    !(
      game.status === "ACTIVE" &&
      suddenDeath(game) &&
      game.players.some((p) => !p.hp)
    ),
    "GAME_OVER",
    "La primera baja termina la expedición.",
  );
  let resolved: Action = intent;
  const wheel = input.wheel;
  let outcome: WheelResult | undefined;
  if (wheel) {
    requireRule(
      intent.type === "STOP_WHEEL" &&
        actorId === wheel.playerId &&
        timing !== undefined,
      "WHEEL_PENDING",
      "Esperá a que se resuelva la ruleta.",
    );
    outcome = resolveWheel(wheel, timing, intent.frameMs);
    delete game.wheel;
    if (wheel.kind === "attack") {
      const paladin =
        game.players.find((p) => p.id === actorId)?.classId === "paladin";
      resolved =
        paladin && wheel.ability === "ultimate"
          ? { type: "CAST_PALADIN", ability: "ultimate" }
          : { type: "ATTACK", targetId: wheel.enemyId, ability: wheel.ability };
    }
  } else
    requireRule(
      intent.type !== "STOP_WHEEL",
      "NO_WHEEL",
      "No hay una ruleta activa.",
    );
  const result = outcome === undefined ? undefined : outcome !== "miss";
  const action = resolved;
  delete game.bossIntroUntil;
  delete game.trickUntil;
  if (action.type === "START") {
    requireRule(
      actorId === null,
      "FORBIDDEN",
      "Solo el coordinador puede comenzar.",
    );
    requireRule(
      game.status === "LOBBY" &&
        game.players.length >= 2 &&
        game.players.length <= partyLimit,
      "NOT_READY",
      "Se necesitan entre dos y seis viajeros.",
    );
    game.status = "ACTIVE";
    if (game.dungeon) {
      prepareDungeonEnemies(game, content, dice);
      // El modo clásico sin reloj no asigna élites.
      if (timing !== undefined) assignElite(game, dice);
    }
    for (const player of game.players) {
      player.battleStats = {
        damageDealt: 0,
        damageTaken: 0,
        kills: 0,
        ...(game.dungeon && { counters: 0, revives: 0, wallsBroken: 0 }),
      };
    }
    game.round = 1;
    game.activePlayerId = game.players[0].id;
    updateEncounter(game, true);
    addEvent(
      game,
      "START",
      "El Anfitrión: «El umbral se abre. Avancen juntos.»",
    );
    game.revision++;
    return game;
  }
  requireRule(
    game.status === "ACTIVE",
    "WRONG_PHASE",
    "La aventura no está activa.",
  );
  const treasure = game.dungeon?.treasure;
  if (action.type === "READY_ABSENT") {
    requireRule(
      actorId === null,
      "FORBIDDEN",
      "Solo la mesa gestiona las ausencias.",
    );
    requireRule(treasure, "WRONG_PHASE", "Esperá al descanso entre combates.");
    actorId = action.playerId;
  }
  requireRule(
    actorId &&
      (treasure ||
        game.plan?.step === "position" ||
        actorId === game.activePlayerId),
    "NOT_YOUR_TURN",
    "Esperá tu turno.",
  );
  const player = game.players.find((p) => p.id === actorId);
  requireRule(player, "FORBIDDEN", "El viajero no pertenece a esta mesa.");
  if (treasure) {
    requireRule(
      !game.dungeon!.ready.includes(player.id) &&
        (action.type === "READY_ABSENT" ||
          action.type === "TRANSFER_COINS" ||
          action.type === "TRANSFER_ITEM" ||
          (game.abyss
            ? ["ABYSS_BUY", "ABYSS_VOTE", "LEARN_TALENT", "READY_ROOM"]
            : [
                "ROAD_DEAL",
                "TAKE_CHARM",
                "ROAD_VOTE",
                "OPEN_TREASURE",
                "READY_ROOM",
                "LEARN_TALENT",
                "EQUIP",
                "UNEQUIP",
                "DISCARD_ITEM",
              ]
          ).includes(action.type)),
      "WRONG_PHASE",
      "La sala de tesoros no permite esa acción.",
    );
  } else {
    requireRule(
      action.type !== "ROAD_DEAL" &&
        action.type !== "ABYSS_BUY" &&
        action.type !== "ABYSS_VOTE" &&
        action.type !== "TAKE_CHARM" &&
        action.type !== "ROAD_VOTE" &&
        action.type !== "OPEN_TREASURE" &&
        action.type !== "READY_ROOM" &&
        (!game.dungeon || action.type !== "LEARN_TALENT"),
      "WRONG_PHASE",
      "Esperá a la sala del tesoro.",
    );
  }
  game.movementSpent ??= spentSteps(game);
  requireRule(
    treasure || player.hp > 0,
    "PLAYER_DEAD",
    "Tu personaje ha caído.",
  );
  requireRule(!player.crossed, "ALREADY_CROSSED", "Ya cruzaste la puerta.");
  requireRule(
    !game.pendingAttack || action.type === "ROLL_ATTACK_D6",
    "ATTACK_PENDING",
    "Primero tirá el D6 del ataque pendiente.",
  );
  switch (action.type) {
    case "TRANSFER_ITEM":
    case "TRANSFER_COINS":
      transfer(game, player, action, content);
      break;
    case "ABYSS_BUY":
      abyssBuy(game, player, action.service, content);
      break;
    case "ABYSS_VOTE":
      abyssVote(game, player, action.curse);
      break;
    case "ROAD_VOTE":
      vote(game, player, action.accept, dice, content);
      break;
    case "TAKE_CHARM":
      takeCharm(game, player, action.kind, content);
      break;
    case "ROAD_DEAL":
      makeDeal(game, player, action.choice, dice, content, giveItem);
      break;
    case "OPEN_TREASURE":
      openTreasure(game, player, action.potion, content, dice);
      break;
    case "READY_ABSENT":
    case "READY_ROOM":
      if (action.type === "READY_ABSENT") {
        const room = game.dungeon!;
        (room.absent ??= []).push(player.id);
        if (!game.abyss && !room.claimed.includes(player.id))
          openTreasure(game, player, null, content, dice);
        addEvent(
          game,
          "ABSENCE",
          "La mesa confirmó la ausencia de " +
            player.name +
            " durante este descanso.",
          undefined,
          { actorId: player.id },
        );
      }
      if (game.abyss) readyWave(game, player, content);
      else {
        // Clientes anteriores que confirman sin votar cuentan como un «paso».
        vote(game, player, false, dice, content, true);
        readyRoom(game, player, content, dice);
      }
      if (!game.dungeon?.treasure) {
        leaveStop(game);
        if (timing !== undefined) assignElite(game, dice);
        assignBossVariant(game, dice);
      }
      break;
    case "LEARN_TALENT":
      learnTalent(game, player, content, action.talentId);
      break;
    case "CLAIM_GEAR": {
      const reward = nextGearReward(player, content);
      requireRule(
        !game.dungeon && reward && action.level === reward.level,
        "GEAR_UNAVAILABLE",
        "Esa recompensa no está disponible.",
      );
      const id = `${player.id}:gear:${reward.level}`;
      requireRule(
        !Object.hasOwn(game.items, id),
        "GEAR_UNAVAILABLE",
        "Ya recibiste esa recompensa.",
      );
      giveItem(
        game,
        player,
        id,
        content.levelGear[player.classId][reward.level - 2],
        content,
      );
      player.claimedGearLevel = reward.level;
      addEvent(
        game,
        "LOOT",
        `${player.name} recibe ${reward.name}.`,
        undefined,
        { actorId: player.id, targetId: id },
      );
      break;
    }
    case "ROLL_MOVEMENT":
      requireRule(
        !findEffect(player, "root"),
        "ROOTED",
        "Las raíces impiden moverte este turno.",
      );
      requireRule(
        game.phase === "MOVEMENT" &&
          game.movementRoll === null &&
          game.movementMode !== "EXPLORATION",
        "ALREADY_ROLLED",
        "El movimiento ya se resolvió.",
      );
      game.movementRoll = dice(6);
      game.movementLeft = movementTotal(game.movementRoll);
      addEvent(
        game,
        "DICE",
        `${player.name}: ${game.movementLeft} casillas de movimiento.`,
        [game.movementRoll],
        { actorId: player.id },
      );
      break;
    case "MOVE_STEP": {
      requireRule(
        !findEffect(player, "root"),
        "ROOTED",
        "Las raíces impiden moverte este turno.",
      );
      requireRule(
        game.phase === "MOVEMENT" && game.movementLeft > 0,
        "NO_MOVEMENT",
        "No hay movimiento disponible.",
      );
      const delta = { UP: [0, -1], DOWN: [0, 1], LEFT: [-1, 0], RIGHT: [1, 0] }[
        action.direction
      ];
      requireRule(delta, "INVALID_DIRECTION", "Usá una dirección cardinal.");
      const next = { x: player.x + delta[0], y: player.y + delta[1] };
      requireRule(
        passable(game, content, next, player.id),
        "BLOCKED_PATH",
        "Esa casilla está bloqueada.",
      );
      player.x = next.x;
      player.y = next.y;
      game.movementLeft--;
      game.movementSpent++;
      break;
    }
    case "FINISH_MOVEMENT":
      requireRule(
        game.phase === "MOVEMENT",
        "WRONG_PHASE",
        "El movimiento ya terminó.",
      );
      game.phase = "ACTION";
      game.movementLeft = 0;
      break;
    case "CAST_PALADIN": {
      requireRule(
        player.classId === "paladin",
        "FORBIDDEN_ABILITY",
        "Solo el paladín puede usar esta habilidad.",
      );
      const cost =
        action.ability === "special"
          ? content.resource.specialCost
          : content.resource.ultimateCost;
      requireRule(
        player.resource >= cost,
        "NOT_ENOUGH_RESOURCE",
        "No tenés suficiente recurso para esa habilidad.",
      );
      if (action.ability === "special") {
        consumeAction(game);
        player.resource -= cost;
        const healing = talentBonus(player, content, "wardHealing");
        for (const member of game.players.filter(
          (candidate) =>
            onBoard(candidate) &&
            (candidate.id === player.id || distance(player, candidate) === 1),
        )) {
          const percent = member.id === player.id ? 75 : 25;
          if (percent >= (member.consecratedBuff?.percent ?? 0)) {
            member.consecratedBuff = {
              percent,
              sourcePlayerId: player.id,
              appliedRound: game.round,
            };
          }
          const restored = Math.min(healing, member.stats.maxHp - member.hp);
          if (restored > 0) {
            member.hp += restored;
            addEvent(
              game,
              "HEAL",
              `Consuelo restaura ${restored} de vida a ${member.name}.`,
              undefined,
              { actorId: player.id, targetId: member.id, amount: restored },
            );
          }
        }
        addEvent(
          game,
          "CONSECRATED_IMPACT",
          `${player.name} refuerza su armadura y resistencia mágica (+75%) y las de sus aliados adyacentes (+25%).`,
          undefined,
          { actorId: player.id, ability: "special" },
        );
        break;
      }
      const targets = game.enemies.filter(
        (enemy) =>
          enemy.hp > 0 &&
          Math.max(
            Math.abs(enemy.x - player.x),
            Math.abs(enemy.y - player.y),
          ) === 1,
      );
      requireRule(
        targets.length > 0,
        "NO_ADJACENT_ENEMIES",
        "No hay enemigos alrededor del paladín.",
      );
      if (timing !== undefined && result === undefined) {
        requireRule(!game.actionUsed, "ACTION_USED", "Ya usaste tu acción.");
        openWheel(
          game,
          "attack",
          player,
          targets[0],
          "ultimate",
          attackPreview(game, player, targets[0]).chance,
          timing,
          dice,
        );
        break;
      }
      consumeAction(game);
      player.resource -= cost;
      const d20 = dice(20);
      beginAttack(
        game,
        content,
        player,
        {
          actorId: player.id,
          targetId: targets[0].id,
          targetIds: targets.map((target) => target.id),
          ability: "ultimate",
          d20,
        },
        "Juicio del guardián",
        dice,
        result,
        wheel?.chance,
      );
      break;
    }
    case "ATTACK": {
      requireRule(!game.actionUsed, "ACTION_USED", "Ya usaste tu acción.");
      const enemy = game.enemies.find((e) => e.id === action.targetId),
        ability = action.ability ?? "basic";
      requireRule(
        player.classId !== "paladin" || ability === "basic",
        "USE_PALADIN_CAST",
        "Usá la habilidad del paladín sin elegir un objetivo.",
      );
      requireRule(
        ["basic", "special", "ultimate"].includes(ability),
        "INVALID_ABILITY",
        "Habilidad no disponible.",
      );
      const plan =
        enemy && ability === "ultimate"
          ? ultimatePreview(game, player, enemy)
          : undefined;
      requireRule(
        enemy && (plan ?? attackPreview(game, player, enemy)).valid,
        "OUT_OF_RANGE",
        "Objetivo fuera de alcance o trayectoria bloqueada.",
      );
      const cost =
        ability === "special"
          ? content.resource.specialCost
          : ability === "ultimate"
            ? content.resource.ultimateCost
            : 0;
      requireRule(
        player.resource >= cost,
        "NOT_ENOUGH_RESOURCE",
        "No tenés suficiente recurso para esa habilidad.",
      );
      if (timing !== undefined && result === undefined) {
        openWheel(
          game,
          "attack",
          player,
          enemy,
          ability,
          attackPreview(game, player, enemy).chance,
          timing,
          dice,
        );
        break;
      }
      consumeAction(game);
      player.resource -= cost;
      if (ability === "basic")
        player.resource = Math.min(
          content.resource.max,
          player.resource + content.resource.basicGain,
        );
      const chance = plan?.chance ?? attackPreview(game, player, enemy).chance;
      const label =
        ability === "basic"
          ? "ataque básico"
          : ability === "special"
            ? "ataque especial"
            : "ulti";
      const roll = result === undefined ? dice(100) : 0;
      const hit = result !== undefined || roll <= chance;
      const d20 = dice(20);
      if (hit) {
        beginAttack(
          game,
          content,
          player,
          {
            actorId: player.id,
            targetId: enemy.id,
            ...(plan && { targetIds: plan.targetIds, path: plan.cells }),
            ability,
            d20,
          },
          label,
          dice,
          result,
          wheel?.chance,
        );
      } else {
        observe(game, { actor: player, targets: [enemy] });
        const dodge = dodged(roll, chance, enemy);
        addEvent(
          game,
          "ATTACK_MISS_ROLL",
          (dodge
            ? `${enemy.name} esquiva ${ability === "ultimate" ? "la" : "el"} ${label} de ${player.name}.`
            : `${player.name} falla su ${label}.`) +
            " La acción y el costo se consumen.",
          [d20],
          {
            actorId: player.id,
            targetId: enemy.id,
            ability,
            amount: 0,
            ...(dodge && { outcome: "dodge" }),
          },
        );
      }
      break;
    }
    case "ROLL_ATTACK_D6": {
      const pending = game.pendingAttack;
      requireRule(
        pending && pending.actorId === player.id,
        "NO_ATTACK_PENDING",
        "No hay un ataque esperando el D6.",
      );
      const ids = pending.targetIds ?? [pending.targetId];
      const targets = ids.map((id) => game.enemies.find((e) => e.id === id));
      requireRule(
        validPendingAttack(game) &&
          targets.every((e): e is Enemy => !!e && e.hp > 0),
        "TARGET_GONE",
        "Un objetivo ya no está disponible.",
      );
      const d6 = dice(6);
      game.pendingAttack = null;
      resolveHits(game, content, player, targets, pending, d6);
      safeLoot(game, content);
      break;
    }
    case "EQUIP": {
      const item = game.items[action.itemId],
        index = player.inventory.indexOf(action.itemId);
      requireRule(
        item && item.ownerId === player.id && index >= 0 && item.slot,
        "ITEM_NOT_OWNED",
        "No podés equipar ese objeto.",
      );
      consumeAction(game);
      player.inventory[index] = player.equipment[item.slot];
      player.equipment[item.slot] = item.id;
      addEvent(
        game,
        "EQUIP",
        `${player.name} equipa ${item.name}.`,
        undefined,
        {
          actorId: player.id,
        },
      );
      break;
    }
    case "UNEQUIP": {
      const id = player.equipment[action.slot],
        index = player.inventory.indexOf(null);
      requireRule(id, "NO_ITEM", "La ranura está vacía.");
      requireRule(index >= 0, "INVENTORY_FULL", "La bolsa está llena.");
      consumeAction(game);
      player.inventory[index] = id;
      player.equipment[action.slot] = null;
      addEvent(
        game,
        "UNEQUIP",
        `${player.name} desequipa ${game.items[id].name}.`,
        undefined,
        { actorId: player.id },
      );
      break;
    }
    case "USE_ITEM": {
      const item = game.items[action.itemId],
        index = player.potions.indexOf(action.itemId);
      requireRule(
        item &&
          item.ownerId === player.id &&
          index >= 0 &&
          (item.heal > 0 || item.restoreResource > 0),
        "ITEM_NOT_OWNED",
        "Ese objeto no se puede consumir.",
      );
      consumeAction(game);
      player.hp = Math.min(player.stats.maxHp, player.hp + item.heal);
      player.resource = Math.min(
        content.resource.max,
        player.resource + item.restoreResource,
      );
      player.potions[index] = null;
      delete game.items[item.id];
      if (item.definitionId === "tonic") {
        player.tonic = 3;
        addEvent(
          game,
          "POTION_BUFF",
          player.name + " gana +3 de daño durante sus próximos dos turnos.",
          undefined,
          { actorId: player.id, source: "POTION" },
        );
        break;
      }
      if (item.definitionId === "cleanse") {
        delete player.effects;
        addEvent(
          game,
          "POTION_CLEANSE",
          player.name + " purifica sus estados negativos.",
          undefined,
          { actorId: player.id, source: "POTION" },
        );
        break;
      }
      addEvent(
        game,
        "HEAL",
        `${player.name} usa una poción: recupera vida y recurso.`,
        undefined,
        { actorId: player.id, source: "POTION" },
      );
      break;
    }
    case "DISCARD_ITEM": {
      const item = game.items[action.itemId];
      const slots = item ? itemSlots(player, item.slot) : player.inventory;
      const index = slots.indexOf(action.itemId);
      requireRule(
        item && item.ownerId === player.id && index >= 0,
        "ITEM_NOT_OWNED",
        "Solo podés descartar un objeto de tu bolsa.",
      );
      requireRule(
        !pendingCurse(game, item),
        "VOTE_PENDING",
        "Esperá el resultado del pacto antes de descartar esta pieza.",
      );
      consumeAction(game);
      slots[index] = null;
      if (player.rune === item.id) delete player.rune;
      delete game.items[item.id];
      addEvent(
        game,
        "DISCARD",
        `${player.name} descarta ${item.name}.`,
        undefined,
        { targetId: item.id },
      );
      break;
    }
    case "REVIVE":
      reviveAlly(game, content, player, action.targetId);
      break;
    case "INTERACT": {
      const chest = game.chests.find((c) => c.id === action.targetId),
        zone = game.zones.find((z) => z.id === action.targetId),
        object = game.interactables.find((o) => o.id === action.targetId);
      const target = chest ?? zone ?? object;
      requireRule(
        target && distance(player, target) <= 1,
        "OUT_OF_RANGE",
        "Acercate a la zona para interactuar.",
      );
      if (chest) {
        if (!chest.opened) {
          openChest(game, player, chest, content, dice);
          break;
        }
        requireRule(
          chest.opened &&
            chest.lootId &&
            game.items[chest.lootId]?.ownerId === "",
          "CHEST_LOCKED",
          "El cofre ya está resuelto y no tiene botín pendiente.",
        );
        const item = game.items[chest.lootId];
        requireItemClass(content, item.definitionId, player.classId);
        const slots = itemSlots(player, item.slot);
        const index = freeItemSlot(slots);
        consumeAction(game);
        item.ownerId = player.id;
        slots[index] = item.id;
        addEvent(
          game,
          "LOOT",
          `${player.name} recoge ${item.name}.`,
          undefined,
          { actorId: player.id, targetId: item.id },
        );
      } else if (object) {
        requireRule(
          !object.used,
          "ALREADY_USED",
          object.kind === "reviver" ||
            object.kind === "pillar" ||
            object.kind === "obelisk"
            ? "Ya se usó ese interactuable."
            : "Ya se recogió ese objeto.",
        );
        if (object.kind === "pillar") {
          activatePillar(game, content, player, object);
          break;
        }
        if (object.kind === "obelisk" && game.stage === 2) {
          const amount = Math.min(100, content.resource.max - player.resource);
          requireRule(
            amount > 0,
            "RESOURCE_FULL",
            "Ya tenés el recurso de clase al máximo.",
          );
          consumeAction(game);
          player.resource += amount;
          object.used = true;
          addEvent(
            game,
            "OBELISK",
            `${player.name} absorbe la luz del obelisco y recupera ${amount} de recurso.`,
            undefined,
            { actorId: player.id, targetId: object.id, amount },
          );
          break;
        }
        if (object.kind === "reviver") {
          const fallen = game.players.filter((member) => member.hp <= 0);
          requireRule(
            fallen.length > 0,
            "NO_FALLEN_PLAYERS",
            "No hay compañeros caídos.",
          );
          const center = { x: object.x, y: object.y + 2 };
          const positions: Point[] = [];
          for (const member of fallen) {
            let destination: Point | undefined;
            for (let radius = 0; radius <= 3 && !destination; radius++) {
              for (let dy = -radius; dy <= radius && !destination; dy++) {
                for (let dx = -radius; dx <= radius; dx++) {
                  if (Math.abs(dx) + Math.abs(dy) !== radius) continue;
                  const candidate = { x: center.x + dx, y: center.y + dy };
                  if (
                    passable(game, content, candidate, member.id) &&
                    !positions.some((point) => same(point, candidate)) &&
                    !game.interactables.some((entry) => same(entry, candidate))
                  ) {
                    destination = candidate;
                    break;
                  }
                }
              }
            }
            requireRule(
              destination,
              "NO_REVIVE_SPACE",
              "No hay espacio libre junto al revividor.",
            );
            positions.push(destination);
          }
          consumeAction(game);
          fallen.forEach((member, index) => {
            member.x = positions[index].x;
            member.y = positions[index].y;
            member.hp = 1;
          });
          object.used = true;
          addEvent(
            game,
            "REVIVE",
            `${player.name} revive a ${fallen.map((member) => member.name).join(", ")}.`,
            undefined,
            { actorId: player.id, targetId: object.id },
          );
          break;
        }
        requireRule(
          Object.hasOwn(content.items, object.itemDefinition),
          "UNKNOWN_ITEM",
          "El objeto no está disponible.",
        );
        requireItemClass(content, object.itemDefinition, player.classId);
        freeItemSlot(
          itemSlots(player, content.items[object.itemDefinition].slot),
        );
        consumeAction(game);
        const itemId = `${game.id}:${object.id}:gather`;
        giveItem(game, player, itemId, object.itemDefinition, content);
        object.used = true;
        addEvent(
          game,
          "GATHER",
          `${player.name} recoge ${game.items[itemId].name} de ${object.name}.`,
        );
      } else if (zone?.kind === "fountain") {
        requireRule(
          !game.fountainUsed.includes(player.id),
          "ALREADY_USED",
          "Ya usaste la fuente en esta expedición.",
        );
        requireRule(
          game.stage !== 2 || player.hp < player.stats.maxHp,
          "HP_FULL",
          "Ya tenés la vida al máximo.",
        );
        consumeAction(game);
        player.hp = Math.min(player.stats.maxHp, player.hp + 8);
        game.fountainUsed.push(player.id);
        addEvent(game, "HEAL", `${player.name} bebe de la fuente.`, undefined, {
          actorId: player.id,
          source: "FOUNTAIN",
        });
      } else {
        const pillars = game.interactables.filter((o) => o.kind === "pillar");
        if (pillars.length) {
          requireRule(
            pillars.every((pillar) => pillar.used),
            "PILLARS_INACTIVE",
            "Activá todos los pilares para invocar al jefe.",
          );
          requireRule(
            game.enemies.some(
              (enemy) => enemy.id === content.finalBoss?.id && enemy.hp === 0,
            ),
            "BOSS_UNDEFEATED",
            "Derrotá al jefe antes de cruzar la puerta.",
          );
        }
        if (game.stage === 1 && pillars.length) {
          consumeAction(game);
          player.crossed = true;
          addEvent(
            game,
            "CROSS",
            `${player.name} cruzó la puerta del Santuario.`,
            undefined,
            { actorId: player.id },
          );
          endTurn(game, content, dice, input, timing);
          break;
        }
        requireRule(
          !game.enemies.some((e) => e.hp > 0),
          "ENEMIES_REMAIN",
          "La puerta de esta demo se abre al limpiar el patio.",
        );
        consumeAction(game);
        game.status = "WON";
        addEvent(game, "WON", "El patio está a salvo. La aventura continuará…");
      }
      break;
    }
    case "STOP_WHEEL":
      endTurn(game, content, dice, input, timing, {
        wheel: wheel!,
        outcome: outcome!,
      });
      break;
    case "END_TURN":
      assist(game, player);
      breakWall(game, player);
      endTurn(game, content, dice, input, timing);
      break;
  }
  if (
    game.dungeon &&
    !treasure &&
    action.type !== "END_TURN" &&
    action.type !== "STOP_WHEEL" &&
    !roomBossFallen(game)
  ) {
    const fallen = game.enemies.find(
      (enemy) => enemy.elite === "explosive" && !enemy.hp,
    );
    if (
      fallen &&
      input.enemies.some((old) => old.id === fallen.id && old.hp > 0)
    )
      detonateElite(game, fallen);
  }
  const fatality = endOnCasualty(game);
  if (
    !treasure &&
    (game.dungeon || game.stage === 2) &&
    game.status === "ACTIVE"
  ) {
    const boss = game.enemies.find((e) => e.archetypeId === "selene");
    const before = input.enemies.find((e) => e.archetypeId === "selene");
    // Un reflejo o una explosión letal pueden cerrar la ronda.
    if (
      action.type !== "STOP_WHEEL" &&
      !player.hp &&
      game.activePlayerId === player.id &&
      (boss?.hp || game.dungeon || !game.players.some(onBoard))
    )
      endTurn(game, content, dice, input, timing);
    if (!game.dungeon && boss && boss.hp === 0 && game.players.some(onBoard)) {
      game.status = "WON";
      game.activePlayerId = null;
      addEvent(
        game,
        "WON",
        "Selene ha caído. La luna vuelve a iluminar el Santuario.",
      );
    } else {
      if (
        boss &&
        before &&
        boss.hp > 0 &&
        selenePhase(boss) !== selenePhase(before)
      )
        addEvent(
          game,
          "LUNAR_PHASE",
          `Selene entra en ${selenePhase(boss) === 3 ? "eclipse" : "luna llena"}. Radio de daño: ${selenePhase(boss) - 1}.`,
          undefined,
          { actorId: boss.id },
        );
    }
  }
  // Un reflejo puede haber terminado el turno y disparado la fase enemiga.
  // La escolta debe caer antes de calcular la recompensa de la sala.
  const bossFell =
    !treasure && game.status === "ACTIVE" && roomBossFallen(game);
  if (bossFell) defeatEscort(game);
  if (
    !fatality &&
    input.stage === game.stage &&
    (bossFell ||
      action.type === "ATTACK" ||
      action.type === "CAST_PALADIN" ||
      action.type === "ROLL_ATTACK_D6" ||
      action.type === "STOP_WHEEL" ||
      action.type === "END_TURN" ||
      action.type === "INTERACT")
  )
    awardProgress(input, game, content);
  if (!treasure) {
    clearRoom(game);
    if (game.dungeon?.treasure) {
      if (game.abyss) waveCleared(game);
      else beginStop(game, dice);
    }
  }
  recordResults(input, game);
  advanceQuest(input, game);
  if (game.status === "ACTIVE" && !game.dungeon?.treasure)
    updateEncounter(game, !!treasure);
  game.revision++;
  assertInventory(game, content);
  assertPerception(game);
  return game;
}
export function assertInventory(game: Game, content: Content) {
  assertEliteState(game);
  const seen = new Set<string>();
  for (const player of game.players) {
    const claimed = player.claimedGearLevel ?? 1;
    requireRule(
      Number.isInteger(claimed) &&
        claimed >= 1 &&
        claimed <= progressView(player, content).level,
      "INVENTORY_CORRUPT",
      "Nivel de recompensa inválido.",
    );
    for (const [slot, id] of Object.entries(player.equipment)) {
      requireRule(
        id === null || game.items[id]?.slot === slot,
        "INVENTORY_CORRUPT",
        "Ranura de equipo inválida.",
      );
    }
    requireRule(
      player.inventory.length === 4,
      "INVENTORY_CORRUPT",
      "Bolsa inválida.",
    );
    requireRule(
      player.potions.length === 4,
      "INVENTORY_CORRUPT",
      "Casillas de pociones inválidas.",
    );
    for (const id of player.inventory)
      if (id)
        requireRule(
          game.items[id]?.slot !== null,
          "INVENTORY_CORRUPT",
          "Poción en la bolsa.",
        );
    for (const id of player.potions)
      if (id)
        requireRule(
          game.items[id]?.slot === null,
          "INVENTORY_CORRUPT",
          "Equipo en casilla de pociones.",
        );
    for (const id of [
      ...player.inventory,
      ...player.potions,
      ...Object.values(player.equipment),
    ]) {
      if (id) {
        requireRule(
          !seen.has(id) && game.items[id]?.ownerId === player.id,
          "INVENTORY_CORRUPT",
          "Identidad de objeto inválida.",
        );
        seen.add(id);
        requireItemClass(content, game.items[id].definitionId, player.classId);
      }
    }
  }
  const drops = new Set<string>();
  for (const chest of game.chests) {
    if (!chest.lootId) continue;
    const item = game.items[chest.lootId];
    requireRule(
      chest.opened &&
        !drops.has(chest.lootId) &&
        (!item ||
          item.ownerId !== "" ||
          chest.itemDefinition === item.definitionId),
      "INVENTORY_CORRUPT",
      "Botín de cofre inválido.",
    );
    drops.add(chest.lootId);
  }
  for (const [id, item] of Object.entries(game.items)) {
    requireRule(
      Object.hasOwn(content.items, item.definitionId),
      "INVENTORY_CORRUPT",
      "Objeto desconocido en el guardado.",
    );
    requireRule(
      item.id === id &&
        validItemOrigin(game, item, content) &&
        ((!item.gear?.cursed && !item.definitionId.startsWith("treasure-")) ||
          (!!game.dungeon &&
            id.startsWith(`${item.originId ?? item.ownerId}:treasure:`))) &&
        matchesDefinition(item, content.items[item.definitionId]) &&
        (item.ownerId ? seen.has(item.id) : drops.has(item.id)),
      "INVENTORY_CORRUPT",
      "Objeto sin referencia.",
    );
  }
}
