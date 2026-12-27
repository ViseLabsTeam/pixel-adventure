// Sin servidor ni base. Replica el primer encuentro con las plantillas del
// laboratorio, sin variantes, usando la misma semilla para los dos modos.
import {
  createGame,
  addPlayer,
  enableDungeon,
  resolve,
  type ClassId,
} from "../packages/core/src/index.js";
import { prototype } from "../packages/content/src/prototype.js";
import { fight } from "../apps/server/src/application/auto-fight.js";
import { labGenerator } from "../apps/server/src/application/combat-lab.js";

const classes: ClassId[] = [
  "paladin",
  "mage",
  "warrior",
  "archer",
  "druid",
  "necromancer",
  "bard",
];

const challenge: "historia" | "normal" = process.argv.includes("--historia")
  ? "historia"
  : "normal";
function setup(size: number, i: number, seed: number) {
  let g = createGame("lab", "ABC234", prototype);
  enableDungeon(g, prototype, 1, challenge);
  g.tactical = true;
  // Rotar los siete héroes por cada puesto, cambiando también las parejas.
  const stride = 1 + (Math.floor(i / classes.length) % (classes.length - 1));
  for (let j = 0; j < size; j++) {
    const id = classes[(i + stride * j) % classes.length];
    g = addPlayer(g, id, id, id, prototype);
  }
  g = resolve(
    g,
    null,
    { type: "START" },
    prototype,
    labGenerator(seed).dice,
    0,
  );
  const heroes = g.players.map(({ classId, resource, x, y }) => ({
    classId,
    resource,
    x,
    y,
    hpPercent: 100,
  }));
  const enemies = g.enemies.map(({ archetypeId, id, x, y }) => ({
    kind: archetypeId ?? id,
    light: id.startsWith("squad-"),
    x,
    y,
    hpPercent: 100,
  }));
  return {
    config: {
      heroes,
      enemies,
      stage: 1 as const,
      room: 1 as const,
      challenge,
      traps: true,
      seed: seed + 1,
    },
    team: heroes.map(({ classId }) => ({
      classId,
      damage: 0,
      armor: 0,
      resistance: 0,
      accuracy: 0,
    })),
  };
}

const count = classes.length * 6;
for (const mode of ["hit", "random"] as const) {
  const totals = classes.map((classId) => ({
    classId,
    games: 0,
    alive: 0,
    dealt: 0,
    taken: 0,
  }));
  for (let size = 2; size <= 6; size++) {
    let wins = 0;
    let rounds = 0;
    let limits = 0;
    for (let i = 0; i < count; i++) {
      const seed = 270001 + 9973 * i;
      const { config, team } = setup(size, i, seed);
      const result = fight(config, team, config.seed, mode);
      wins += Number(result.outcome === "won");
      limits += Number(result.outcome === "limit");
      rounds += result.rounds;
      for (const hero of result.heroes) {
        const t = totals.find((t) => t.classId === hero.classId)!;
        t.games++;
        t.alive += Number(hero.survived);
        t.dealt += hero.dealt;
        t.taken += hero.taken;
      }
    }
    console.log({
      challenge,
      mode,
      size,
      wins,
      count,
      limits,
      rounds: (rounds / count).toFixed(1),
    });
  }
  console.table(
    totals.map(({ classId, games, alive, dealt, taken }) => ({
      classId,
      games,
      alive,
      dealt: (dealt / games).toFixed(1),
      taken: (taken / games).toFixed(1),
    })),
  );
}
