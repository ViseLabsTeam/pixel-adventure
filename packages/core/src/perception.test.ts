import { describe, expect, it } from "vitest";
import { prototype, spawnEnemy } from "@umbral/content/prototype";
import {
  addPlayer,
  createGame,
  enablePerception,
  isStealth,
  canSee,
  visionView,
  resolve,
  type Action,
  type ClassId,
  type Content,
  type Dice,
  type Enemy,
  type Game,
} from "./index";

const arena: Content = {
  ...prototype,
  map: {
    minX: 0,
    minY: 0,
    width: 20,
    height: 14,
    terrain: Array(14).fill("1".repeat(20)),
    walls: [],
    spawns: [
      { x: 3, y: 5 },
      { x: 0, y: 0 },
    ],
  },
  chests: [],
  zones: [],
  interactables: [],
  enemies: [],
};
type Facing = NonNullable<Enemy["awareness"]>["facing"];
function foe(id: string, x: number, y = 5, facing: Facing = "W"): Enemy {
  return {
    ...spawnEnemy("goblin", x, y, id),
    hp: 200,
    maxHp: 200,
    defense: 0,
    resistance: 0,
    awareness: { facing },
  };
}
const noDice: Dice = () => {
  throw new Error("Tirada inesperada");
};
function lobby(hero: ClassId = "warrior") {
  let game = createGame("vision", "ABC234", arena);
  game = addPlayer(game, "one", "Ada", hero, arena);
  return addPlayer(
    game,
    "two",
    "Bea",
    hero === "mage" ? "archer" : "mage",
    arena,
  );
}
function start(
  enemies: Enemy[],
  hero: ClassId = "warrior",
  walls: Game["map"]["walls"] = [],
) {
  const game = lobby(hero);
  game.enemies = enemies;
  game.map.walls = walls;
  const orientations = enemies.map((e) => e.awareness!.facing);
  enablePerception(game);
  game.enemies.forEach((e, i) => {
    e.awareness = { facing: orientations[i] };
  });
  return resolve(game, null, { type: "START" }, arena, noDice);
}
function act(game: Game, action: Action, dice: Dice = noDice) {
  return resolve(game, game.activePlayerId, action, arena, dice);
}
function round(game: Game) {
  return act(act(game, { type: "END_TURN" }), { type: "END_TURN" });
}
const attack = { type: "ATTACK", targetId: "foe", ability: "basic" } as const;

describe("campo visual", () => {
  it("descarta coordenadas fraccionales antes de recorrer la línea de visión", () => {
    const game = start([foe("foe", 5)]);
    const enemy = game.enemies[0];
    expect(canSee(game, enemy, { x: 3.5, y: 5 })).toBe(false);
    expect(canSee(game, { ...enemy, y: 5.5 }, { x: 3, y: 5 })).toBe(false);
  });
  it("dos muros que comparten una esquina bloquean el borde diagonal del cono", () => {
    const game = start([foe("foe", 5, 7)], "warrior", [
      { x: 4, y: 7 },
      { x: 5, y: 6 },
    ]);
    expect(canSee(game, game.enemies[0], game.players[0])).toBe(false);
    expect(isStealth(game)).toBe(true);
  });
  it("orienta y alerta también a las amenazas nuevas de un cofre y del último pilar", () => {
    const game = start([]);
    game.chests = [
      { id: "box", x: 4, y: 5, itemDefinition: "potion", opened: false },
    ];
    game.interactables = [
      {
        id: "pillar",
        name: "Pilar",
        x: 3,
        y: 4,
        used: false,
        kind: "pillar",
        itemDefinition: "",
      },
    ];
    for (const targetId of ["box", "pillar"]) {
      const next = act(game, { type: "INTERACT", targetId }, () => 3);
      expect(next.enemies).toHaveLength(1);
      expect(next.enemies[0].awareness?.memory).toEqual({
        x: 3,
        y: 5,
        remaining: 2,
      });
      expect(isStealth(next)).toBe(false);
      expect(next.encounterMode).toBe("COMBAT");
    }
  });
  it("la versión clásica conserva la proximidad y el D6 aunque el enemigo no esté mirando", () => {
    const game = lobby();
    game.enemies = [spawnEnemy("goblin", 4, 5, "foe")];
    const classic = resolve(game, null, { type: "START" }, arena, noDice);
    expect(classic.perceptionVersion).toBeUndefined();
    expect(visionView(classic, classic.enemies[0])).toBeUndefined();
    expect(isStealth(classic)).toBe(false);
    expect(classic.encounterMode).toBe("COMBAT");
    expect(act(classic, attack, () => 1).pendingAttack).toMatchObject({
      targetId: "foe",
      d20: 1,
    });
  });
  it.each([
    ["N", 0, -1],
    ["E", 1, 0],
    ["S", 0, 1],
    ["W", -1, 0],
  ] as const)(
    "%s incluye los dos bordes a 45°, respeta Manhattan y excluye la espalda adyacente",
    (facing, dx, dy) => {
      const game = start([foe("foe", 9, 6, facing)]);
      const enemy = game.enemies[0];
      const point = (forward: number, side: number) => ({
        x: enemy.x + forward * dx - side * dy,
        y: enemy.y + forward * dy + side * dx,
      });
      const snapshot = structuredClone(game);
      const view = visionView(game, enemy)!;
      expect(view.facing).toBe(facing);
      for (const [forward, side, visible] of [
        [1, 1, true],
        [1, -1, true],
        [2, 2, true],
        [2, -2, true],
        [5, 0, true],
        [3, 2, true],
        [0, 1, false],
        [-1, 0, false],
        [1, 2, false],
        [1, -2, false],
        [3, 3, false],
        [6, 0, false],
      ] as const) {
        const cell = point(forward, side);
        expect(canSee(game, enemy, cell)).toBe(visible);
        expect(view.cells.some((p) => p.x === cell.x && p.y === cell.y)).toBe(
          visible,
        );
      }
      expect(game).toEqual(snapshot);
    },
  );
  it.each(["goblin-archer", "final-boss"])(
    "amplía a seis el alcance de %s",
    (archetypeId) => {
      const game = start([{ ...foe("foe", 10), archetypeId }]);
      const enemy = game.enemies[0];
      expect(canSee(game, enemy, { x: 4, y: 5 })).toBe(true);
      expect(canSee(game, enemy, { x: 3, y: 5 })).toBe(false);
    },
  );
  it("un muro interrumpe la detección y la búsqueda no sale del mapa", () => {
    const game = start([foe("foe", 5)], "warrior", [{ x: 4, y: 5 }]);
    const enemy = game.enemies[0];
    expect(canSee(game, enemy, game.players[0])).toBe(false);
    expect(isStealth(game)).toBe(true);
    expect(visionView(game, enemy)?.state).toBe("idle");
    expect(visionView(game, enemy)?.cells).not.toContainEqual({ x: 3, y: 5 });
    expect(round(game).enemies[0]).toEqual(enemy);
    enemy.x = 1;
    expect(
      visionView(game, enemy)!.cells.every((p) => p.x >= 0 && p.y >= 0),
    ).toBe(true);
  });
});

describe("alarma y búsqueda", () => {
  it.each([false, true])(
    "solo avisa a quien ve al vigía, independientemente del orden invertido %s",
    (reverse) => {
      const enemies = [foe("A", 5), foe("B", 10), foe("C", 15)];
      const game = start(reverse ? enemies.reverse() : enemies);
      const get = (id: string) => game.enemies.find((e) => e.id === id)!;
      expect(visionView(game, get("A"))?.state).toBe("alert");
      expect(visionView(game, get("B"))?.state).toBe("searching");
      expect(get("B").awareness?.memory).toEqual({ x: 3, y: 5, remaining: 2 });
      expect(visionView(game, get("C"))?.state).toBe("idle");
      expect(get("C").awareness?.memory).toBeUndefined();
      expect(isStealth(game)).toBe(false);
      expect(game.encounterMode).toBe("COMBAT");
      const after = act(game, { type: "END_TURN" });
      expect(
        after.enemies.find((e) => e.id === "C")?.awareness?.memory,
      ).toBeUndefined();
    },
  );
  it("no transmite la alarma a través de un muro ni a quien mira en sentido contrario", () => {
    const game = start(
      [foe("A", 5), foe("B", 10), foe("C", 5, 9, "S")],
      "warrior",
      [{ x: 7, y: 5 }],
    );
    expect(game.enemies.map((e) => visionView(game, e)?.state)).toEqual([
      "alert",
      "idle",
      "idle",
    ]);
  });
  it("si pierde de vista al héroe, investiga dos fases la última posición real sin seguirlo a escondidas", () => {
    const game = start([foe("A", 8)]);
    const initial = game.enemies[0].awareness?.memory;
    expect(initial).toEqual({ x: 3, y: 5, remaining: 2 });
    const hidden = structuredClone(game);
    hidden.players[0].x = 10;
    const snapshot = structuredClone(hidden);
    const next = round(hidden);
    expect(hidden).toEqual(snapshot);
    expect(next.enemies[0]).toMatchObject({
      x: 7,
      y: 5,
      awareness: { memory: { x: 3, y: 5, remaining: 1 } },
    });
    expect(visionView(next, next.enemies[0])?.state).toBe("searching");
    expect(isStealth(next)).toBe(false);
    const expired = round(structuredClone(next));
    expect(expired.enemies[0].x).toBe(6);
    expect(expired.enemies[0].awareness?.memory).toBeUndefined();
    expect(visionView(expired, expired.enemies[0])?.state).toBe("idle");
    expect(isStealth(expired)).toBe(true);
    expect(expired.encounterMode).toBe("EXPLORATION");
    expect(round(expired).enemies[0].x).toBe(6);
  });
  it("al cruzar el cono durante un paso se pierde el sigilo y comienza el combate", () => {
    const game = start([foe("foe", 9)]);
    expect(game.movementLeft).toBe(6);
    const next = act(game, { type: "MOVE_STEP", direction: "RIGHT" });
    expect(next.players[0].x).toBe(4);
    expect(isStealth(next)).toBe(false);
    expect(next.encounterMode).toBe("COMBAT");
    expect(next.enemies[0].awareness?.memory).toMatchObject({ x: 4, y: 5 });
    expect(next.movementLeft).toBeLessThan(6);
  });
});

describe("apertura de combate por sorpresa", () => {
  it("sin daño positivo conserva la apertura pero no declara un crítico", () => {
    const game = start([{ ...foe("foe", 4, 5, "E"), defense: 30 }]);
    const next = act(game, attack, () => 1);
    const events = next.events.filter((e) => e.kind.startsWith("ATTACK"));
    expect(events.map((e) => e.kind)).toEqual(["ATTACK_D20", "ATTACK"]);
    for (const e of events) {
      expect(e.surprise).toBe(true);
      expect(e.amount).toBe(0);
      expect(e.outcome).toBeUndefined();
    }
    expect(isStealth(next)).toBe(false);
  });
  it("sustituye el D6 por ×1,50, descuenta defensa, aplica marca y no repite el golpe", () => {
    const game = start([
      {
        ...foe("foe", 4, 5, "E"),
        defense: 3,
        effects: [{ kind: "mark", remaining: 2, sourceId: "two" }],
      },
    ]);
    expect(isStealth(game)).toBe(true);
    const snapshot = structuredClone(game);
    const rolls: number[] = [];
    const next = act(game, attack, (sides) => {
      rolls.push(sides);
      return sides === 20 ? 10 : 1;
    });
    expect(rolls).toEqual([100, 20]);
    expect(game).toEqual(snapshot);
    expect(next.revision).toBe(game.revision + 1);
    expect(next.pendingAttack).toBeNull();
    expect(next.actionUsed).toBe(true);
    expect(next.enemies[0].hp).toBe(185);
    expect(next.players[0].battleStats?.damageDealt).toBe(15);
    expect(
      next.events.filter((e) => e.kind.startsWith("ATTACK")),
    ).toMatchObject([
      { kind: "ATTACK_D20", outcome: "critical", surprise: true, dice: [10] },
      {
        kind: "ATTACK",
        outcome: "critical",
        surprise: true,
        dice: [10],
        amount: 15,
      },
    ]);
    expect(isStealth(next)).toBe(false);
    expect(() => act(next, { type: "ROLL_ATTACK_D6" })).toThrow(
      expect.objectContaining({ code: "NO_ATTACK_PENDING" }),
    );
    expect(() => act(next, attack)).toThrow(
      expect.objectContaining({ code: "ACTION_USED" }),
    );
  });
  it("fallar también revela al atacante, cobra la especial y deja alerta para el turno aliado", () => {
    const game = start([foe("foe", 4, 5, "E")]);
    const rolls: number[] = [];
    const next = act(game, { ...attack, ability: "special" }, (sides) => {
      rolls.push(sides);
      return sides;
    });
    expect(rolls).toEqual([100, 20]);
    expect(next.pendingAttack).toBeNull();
    expect(next.players[0].resource).toBe(0);
    expect(next.enemies[0].hp).toBe(200);
    expect(next.enemies[0].effects).toBeUndefined();
    expect(next.events.some((e) => e.kind === "ATTACK_MISS_ROLL")).toBe(true);
    expect(next.events.some((e) => e.outcome === "critical")).toBe(false);
    expect(isStealth(next)).toBe(false);
    const ally = act(next, { type: "END_TURN" });
    expect(isStealth(ally)).toBe(false);
  });
  it("un enemigo que ya está buscando impide sorprender a otro aunque esté de espaldas", () => {
    const game = start([foe("foe", 4, 5, "E"), foe("watch", 14, 10, "E")]);
    game.enemies[1].awareness!.memory = { x: 17, y: 10, remaining: 1 };
    expect(isStealth(game)).toBe(false);
    const next = act(game, attack, () => 1);
    expect(next.pendingAttack?.targetId).toBe("foe");
    expect(next.events.some((e) => e.surprise)).toBe(false);
  });
  it("el Juicio del paladín usa un único D20 por sorpresa contra todos los vecinos", () => {
    const game = start(
      [foe("east", 4, 5, "E"), foe("west", 2, 5, "W")],
      "paladin",
    );
    game.players[0].resource = prototype.resource.max;
    expect(isStealth(game)).toBe(true);
    const rolls: number[] = [];
    const next = act(
      game,
      { type: "CAST_PALADIN", ability: "ultimate" },
      (sides) => {
        rolls.push(sides);
        return 20;
      },
    );
    expect(rolls).toEqual([20]);
    expect(next.players[0].resource).toBe(0);
    expect(next.pendingAttack).toBeNull();
    expect(next.events.filter((e) => e.kind === "ATTACK")).toMatchObject([
      { targetId: "east", dice: [20], surprise: true, amount: 48 },
      { targetId: "west", dice: [20], surprise: true, amount: 48 },
    ]);
    expect(next.events.some((e) => e.kind === "ATTACK_D6")).toBe(false);
  });
  it("acredita daño, baja y experiencia al matar sin D6", () => {
    const game = start([{ ...foe("foe", 4, 5, "E"), hp: 2 }]);
    const next = act(game, attack, (sides) => (sides === 20 ? 20 : 1));
    expect(next.players[0].battleStats).toMatchObject({
      damageDealt: 2,
      kills: 1,
    });
    expect(next.players.map((p) => p.progress?.xp)).toEqual([25, 25]);
    expect(next.events.filter((e) => e.kind === "XP_GAINED")).toHaveLength(1);
  });
});
