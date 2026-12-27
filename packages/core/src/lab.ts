import type {
  BattleOrder,
  ClassId,
  Content,
  Dice,
  Enemy,
  Game,
  Point,
  addPlayer,
  createGame,
  resolve,
} from "./index";
import { beginPlan } from "./battle-plan";
import {
  type Challenge,
  difficultyFor,
  enableDungeon,
  roomMap,
  scaledEnemyHp,
} from "./dungeon";
import { partyLimit } from "./party";
import { requireRule } from "./rule-error";
import { same } from "./targeting";

type Placement = Point & { hpPercent: number };
export interface LabConfig {
  heroes: (Placement & { classId: ClassId; resource: number })[];
  enemies: (Placement & { kind: string; light: boolean })[];
  stage: 1 | 2 | 3;
  room: 1 | 2 | 3;
  challenge: Challenge;
  traps: boolean;
}
export type LabCommands =
  | (Point & { playerId: string })[]
  | { playerId: string; order: BattleOrder }[];
export interface LabRolls {
  attack: "hit" | "miss" | "random";
  defense: "take" | "dodge" | "counter" | "random";
  d20: number;
  d6: number;
}

const names: Record<ClassId, string> = {
  warrior: "Guerrero",
  archer: "Arquera",
  paladin: "Paladín",
  bard: "Bardo",
  necromancer: "Nigromante",
  mage: "Mago",
  druid: "Druida",
};

export function labEnemies(content: Content): Enemy[] {
  const catalog = new Map<string, Enemy>();
  function add(template: Omit<Enemy, "x" | "y">) {
    const kind = template.archetypeId ?? template.id;
    if (!catalog.has(kind))
      catalog.set(kind, {
        ...structuredClone(template),
        id: kind,
        archetypeId: kind,
        x: 0,
        y: 0,
      });
  }
  for (const enemy of content.enemies) add(enemy);
  if (content.chestSnake) add({ ...content.chestSnake, id: "snake" });
  if (content.finalBoss) add(content.finalBoss);
  for (const enemy of content.sanctuary.enemies) add(enemy);
  for (const enemy of content.forgeEnemies) add(enemy);
  return [...catalog.values()];
}

const between = (value: number, min: number, max: number) =>
  Number.isInteger(value) && value >= min && value <= max;
const health = (max: number, percent: number) =>
  Math.max(1, Math.round((max * percent) / 100));

function validateSetup(config: LabConfig, content: Content) {
  requireRule(
    between(config.heroes.length, 1, partyLimit) &&
      between(config.enemies.length, 1, 18) &&
      between(config.stage, 1, 3) &&
      between(config.room, 1, 3) &&
      config.heroes.every((h) => between(h.resource, 0, content.resource.max)),
    "INVALID_SETUP",
    "Revisá el tamaño de los bandos, la sala y los recursos.",
  );
  const map = roomMap(config.room, config.stage);
  const occupied = [...map.walls];
  for (const unit of [...config.heroes, ...config.enemies]) {
    requireRule(
      between(unit.x, 0, map.width - 1) &&
        between(unit.y, 0, map.height - 1) &&
        between(unit.hpPercent, 1, 100) &&
        !occupied.some((other) => same(other, unit)),
      "INVALID_PLACEMENT",
      "Cada participante necesita una casilla libre y al menos 1 % de vida.",
    );
    occupied.push(unit);
  }
  return map;
}

export function initLab(
  config: LabConfig,
  content: Content,
  dice: Dice,
  create: typeof createGame,
  seat: typeof addPlayer,
): Game {
  const map = validateSetup(config, content);
  let game = create("lab", "", content);
  // Usamos la preparación del equipo de expedición, sin iniciar una campaña
  // ni conceder una excepción al mínimo de viajeros de START.
  enableDungeon(game, content, 1, config.challenge);
  for (const { classId } of config.heroes)
    game = seat(game, classId, names[classId], classId, content);
  for (const player of game.players) {
    const configHero = config.heroes[player.slot];
    player.x = configHero.x;
    player.y = configHero.y;
    player.hp = health(player.stats.maxHp, configHero.hpPercent);
    player.resource = configHero.resource;
    player.battleStats = { damageDealt: 0, damageTaken: 0, kills: 0 };
  }
  game.map = map;
  game.stage = config.stage;
  const balance = 2;
  const difficulty = difficultyFor(game.players.length, balance);
  game.dungeon = {
    ...game.dungeon!,
    room: config.room,
    formation: 2,
    balance,
    difficulty,
  };
  const catalog = labEnemies(content);
  const copies = new Map<string, number>();
  game.enemies = config.enemies.map(({ kind, x, y, hpPercent, light }) => {
    const template = catalog.find((e) => e.id === kind);
    requireRule(template, "MISSING_ENEMY", "Ese enemigo no está disponible.");
    const number = (copies.get(kind) ?? 0) + 1;
    copies.set(kind, number);
    const maxHp = scaledEnemyHp(
      kind,
      template.maxHp,
      config.challenge,
      light,
      difficulty,
    );
    return {
      ...structuredClone(template),
      id: number === 1 ? kind : kind + "-" + number,
      name: number === 1 ? template.name : template.name + " · " + number,
      x,
      y,
      maxHp,
      hp: health(maxHp, hpPercent),
    };
  });
  game.status = "ACTIVE";
  game.round = 1;
  game.activePlayerId = game.players[0].id;
  game.tactical = true;
  game.events = [];
  game.labDamage = [];
  if (!config.traps) game.labNoTraps = true;
  beginPlan(game, dice);
  return game;
}

// La muestra aleatoria usa el desplazamiento de la propia ruleta. Para
// forzar un resultado elegimos el instante de una vuelta, sin tocar sus
// sectores ni la validación del motor. Si no hay azul, el centro es verde.
function stopTime(wheel: NonNullable<Game["wheel"]>, options: LabRolls) {
  const choice = wheel.kind === "attack" ? options.attack : options.defense;
  if (choice === "random") return wheel.startsAt;
  if (choice === "miss" || choice === "take") return wheel.endsAt;
  const angle = wheel.chance * (choice === "dodge" ? 2 : 5);
  const progress = (angle - wheel.offset + 1000) % 1000;
  return wheel.startsAt + Math.round((progress * wheel.periodMs) / 1000);
}

export function resolveLab(
  input: Game,
  commands: LabCommands,
  options: LabRolls,
  content: Content,
  dice: Dice,
  apply: typeof resolve,
): Game {
  const step = input.plan?.step;
  requireRule(
    input.labDamage &&
      input.status === "ACTIVE" &&
      (step === "position" || step === "attack"),
    "WRONG_PHASE",
    "Iniciá un combate de prueba antes de enviar órdenes.",
  );
  requireRule(
    between(options.d20, 0, 20) &&
      between(options.d6, 0, 6) &&
      ["hit", "miss", "random"].includes(options.attack) &&
      ["take", "dodge", "counter", "random"].includes(options.defense),
    "INVALID_ROLL",
    "Revisá los dados y las ruletas de prueba.",
  );
  const party = input.players.filter((p) => p.hp && !p.crossed);
  requireRule(
    commands.length === party.length &&
      party.every((p) => commands.some((c) => c.playerId === p.id)) &&
      commands.every((c) => "order" in c === (step === "attack")),
    "INVALID_ORDERS",
    "Enviá una orden de esta etapa por cada héroe en pie.",
  );
  let game: Game = { ...input, events: [], labDamage: [] };
  const roll: Dice = (sides) => {
    if (sides === 20 && options.d20) return options.d20;
    if (sides === 6 && options.d6) return options.d6;
    return dice(sides);
  };
  let now = 0;
  for (const command of commands)
    game = apply(
      game,
      command.playerId,
      "order" in command
        ? { type: "PLAN_ATTACK", order: command.order }
        : { type: "PLAN_MOVE", x: command.x, y: command.y },
      content,
      roll,
      now,
    );
  // Un ataque, una ruleta y un fin de turno por héroe, y como máximo una
  // reacción por enemigo. Acotar la tanda también ante una regresión.
  let remaining = game.players.length * 3 + game.enemies.length + 1;
  while (game.plan?.step === "resolve") {
    requireRule(
      remaining-- > 0,
      "INVALID_ROUND",
      "No se pudo cerrar la ronda de prueba.",
    );
    const wheel = game.wheel;
    if (wheel) now = stopTime(wheel, options);
    game = apply(
      game,
      wheel?.playerId ?? null,
      wheel ? { type: "STOP_WHEEL" } : { type: "ADVANCE_PLAN" },
      content,
      roll,
      now,
    );
  }
  if (game.dungeon?.treasure) {
    game.status = "WON";
    delete game.roadStop;
  }
  return game;
}
