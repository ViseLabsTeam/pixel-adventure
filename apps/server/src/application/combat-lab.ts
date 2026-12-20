import { randomUUID } from "node:crypto";
import { prototype } from "@umbral/content/prototype";
import {
  attackPreview,
  createLab,
  effectiveStats,
  enemyRole,
  labEnemies,
  planView,
  battlefield,
  roomMap,
  RuleError,
  runLab,
  supportBonus,
  ultimatePreview,
  type Enemy,
  type Game,
  type Player,
} from "@umbral/core";
import {
  labInputSchema,
  labViewSchema,
  labCatalogSchema,
  type LabView,
} from "@umbral/protocol";

function foe(e: Enemy) {
  const kind = e.archetypeId ?? e.id;
  return {
    kind,
    name: e.name,
    role: enemyRole(e),
    maxHp: e.maxHp,
    range: e.range,
    defense: e.defense,
    resistance: e.resistance,
  };
}
const levels = [1, 2, 3] as const;
export function labCatalog() {
  return labCatalogSchema.parse({
    enemies: labEnemies(prototype).map(foe),
    maps: levels.flatMap((stage) =>
      levels.map((room) => {
        const { width, height, walls } = roomMap(room, stage);
        return { stage, room, width, height, walls };
      }),
    ),
    maxResource: prototype.resource.max,
    specialCost: prototype.resource.specialCost,
    ultimateCost: prototype.resource.ultimateCost,
  });
}

function unit(u: Player | Enemy) {
  const { accuracy, dodge, agility } = "stats" in u ? u.stats : u;
  return {
    id: u.id,
    hp: u.hp,
    x: u.x,
    y: u.y,
    accuracy,
    dodge,
    agility,
    effects: (u.effects ?? []).map((e) => e.kind + " · " + e.remaining),
  };
}
interface Snapshot {
  game: Game;
  seed: number;
}
interface Trial {
  current: Snapshot;
  previous?: Snapshot;
  revision: number;
  expires: number;
}
function present(token: string, trial: Trial): LabView {
  const g = trial.current.game;
  const step =
    g.status === "LOST"
      ? "lost"
      : g.status === "WON" || g.dungeon?.treasure
        ? "won"
        : g.plan?.step;
  const result: LabView = {
    token,
    revision: trial.revision,
    round: g.round,
    step:
      step === "position" ||
      step === "attack" ||
      step === "lost" ||
      step === "won"
        ? step
        : invalidStep(),
    canBack: !!trial.previous,
    sprung: g.plan?.sprung ?? [],
    field: battlefield(g, prototype),
    broken: g.dungeon?.broken,
    heroes: g.players.map((p) => {
      const { maxHp, defense, resistance, accuracy, dodge, agility, range } =
        effectiveStats(g, p);
      return {
        ...unit(p),
        accuracy,
        dodge,
        agility,
        maxHp,
        defense,
        resistance,
        range,
        classId: p.classId,
        resource: p.resource,
        moves: planView(g, p.id)?.options ?? [],
        targets:
          step !== "attack" || !p.hp
            ? []
            : g.enemies
                .filter((e) => e.hp > 0)
                .map((e) => {
                  const ult = ultimatePreview(g, p, e);
                  return {
                    id: e.id,
                    ...attackPreview(g, p, e),
                    ultimate: ult.valid,
                    area: ult.targetIds,
                  };
                }),
      };
    }),
    enemies: g.enemies.map((e) => ({
      ...foe(e),
      ...unit(e),
      boost: supportBonus(g, e),
      ...(e.bound && { bound: e.bound }),
    })),
    damage: g.labDamage ?? [],
    events: g.events.map((e) => e.text),
  };
  return labViewSchema.parse(result);
}
function invalidStep(): never {
  throw new RuleError("WRONG_PHASE", "No se puede resolver esa etapa.");
}

// El generador de la práctica se puede rebobinar. Nunca se usa al crear una campaña.
export function labGenerator(seed: number) {
  return {
    dice: (sides: number) => {
      seed = (seed * 48271) % 2147483647;
      return 1 + Math.floor((seed / 2147483647) * sides);
    },
    state: () => seed,
  };
}
const ttl = 30 * 60_000;
const defaults = {
  attack: "random",
  defense: "random",
  d20: 0,
  d6: 0,
} as const;

// Sin sesiones de campaña, persistencia ni temporizadores de partida. Un único
// paso es sincrónico y sólo se publica tras validar completamente la respuesta.
export function createLabService() {
  const trials = new Map<string, Trial>();
  return (input: unknown, token?: string, now = Date.now()) => {
    const parsed = labInputSchema.safeParse(input);
    if (!parsed.success)
      throw new RuleError(
        "INVALID_INPUT",
        "Revisá el escenario, las órdenes y las tiradas.",
      );
    const request = parsed.data;
    for (const [key, t] of trials) if (t.expires <= now) trials.delete(key);
    const expires = now + ttl;
    if (request.type === "start") {
      const rng = labGenerator(request.config.seed);
      const game = createLab(request.config, prototype, rng.dice);
      const trial = {
        current: { game, seed: rng.state() },
        revision: 0,
        expires,
      };
      const key = randomUUID();
      const result = present(key, trial);
      if (token) trials.delete(token);
      if (trials.size >= 96) trials.delete(trials.keys().next().value!);
      trials.set(key, trial);
      return result;
    }
    const current = token && trials.get(token);
    if (!token || !current)
      throw new RuleError(
        "UNAUTHORIZED",
        "La práctica venció. Reiniciá el escenario.",
      );
    if (current.revision !== request.revision)
      throw new RuleError(
        "STALE",
        "La práctica ya avanzó. Reiniciá el escenario.",
      );
    const revision = current.revision + 1;
    let next: Trial;
    if (request.type === "back") {
      if (!current.previous) invalidStep();
      next = { current: current.previous, revision, expires };
    } else {
      const { game, seed } = current.current;
      if (game.plan?.step !== request.type) invalidStep();
      const rng = labGenerator(seed);
      const resolved = runLab(
        structuredClone(game),
        request.commands,
        request.type === "attack" ? request.rolls : defaults,
        prototype,
        rng.dice,
      );
      next = {
        current: { game: resolved, seed: rng.state() },
        previous: current.current,
        revision,
        expires,
      };
    }
    const result = present(token, next);
    trials.delete(token);
    trials.set(token, next);
    return result;
  };
}
