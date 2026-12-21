// Fixtures versionados. No representan el balance definitivo.
import { courtyardTerrain } from "./courtyard-terrain";
import { courtyardCollision } from "./courtyard-collision";
import { courtyardSpawns } from "./courtyard-spawns";
import {
  courtyardChests,
  courtyardInteractables,
  courtyardEnemies,
} from "./courtyard-placements";
import enemyRecipes from "../enemy-recipes.json";
import { moonSanctuary } from "./moon-sanctuary";
import { moonEnemies } from "./moon-enemies";
import { forgeEnemies } from "./forge-enemies";
import { enemyVariants } from "./enemy-variants";
import { roadPrices, treasureCoins } from "./road-economy";
import { moonSites } from "./moon-sites";
import lunarPlan from "../moon-sanctuary.json";
import {
  itemDefinitions,
  starterItems,
  legacyClassItems,
  levelGear,
  treasureVariants,
} from "./items";
import { levelThresholds, talentTrees } from "./progression";
export { enemyRecipes };
const enemyPlacements: readonly {
  id: string;
  archetypeId: keyof typeof enemyRecipes;
  x: number;
  y: number;
}[] = courtyardEnemies;
export function spawnEnemy(
  archetypeId: keyof typeof enemyRecipes,
  x: number,
  y: number,
  id: string = archetypeId,
) {
  const recipe = enemyRecipes[archetypeId];
  return { id, archetypeId, ...recipe, x, y, hp: recipe.maxHp };
}
const basePrototype = {
  forgeEnemies,
  version: "prototype-content-0.3.0",
  sanctuary: {
    enemies: moonEnemies,
    chests: moonSites
      .filter((s) => s.kind === "chest")
      .map(({ id, x, y }) => ({
        id,
        x,
        y,
        opened: false,
        itemDefinition: "potion",
      })),
    zones: moonSites
      .filter((s) => s.kind === "fountain")
      .map(({ id, x, y, name }) => ({
        id,
        x,
        y,
        name,
        kind: "fountain" as const,
      })),
    interactables: moonSites
      .filter((s) => s.kind !== "chest" && s.kind !== "fountain")
      .map(({ id, x, y, name, kind }) => ({
        id,
        x,
        y,
        name,
        kind,
        used: false,
        itemDefinition: kind === "lotus" ? "potion" : "",
      })),
    map: {
      minX: 0,
      minY: 0,
      width: moonSanctuary.width,
      height: moonSanctuary.height,
      terrain: moonSanctuary.terrain,
      spawns: moonSanctuary.spawns,
      walls: lunarPlan.grid.flatMap((row, y) =>
        Array.from(row).flatMap((c, x) =>
          c === "o" || c === "#" ? [{ x, y }] : [],
        ),
      ),
    },
  },
  classes: {
    necromancer: {
      maxHp: 34,
      accuracy: 8,
      dodge: 3,
      agility: 4,
      defense: 1,
      resistance: 5,
      range: 2,
      damageType: "magic" as const,
      damageMultiplier: 1,
      physicalDamage: 1,
      magicDamage: 7,
    },
    druid: {
      maxHp: 36,
      accuracy: 8,
      dodge: 4,
      agility: 4,
      defense: 2,
      resistance: 5,
      range: 2,
      damageType: "magic" as const,
      damageMultiplier: 1.05,
      physicalDamage: 1,
      magicDamage: 7,
    },
    bard: {
      maxHp: 38,
      accuracy: 9,
      dodge: 5,
      agility: 6,
      defense: 2,
      resistance: 3,
      range: 2,
      damageType: "magic" as const,
      damageMultiplier: 0.95,
      physicalDamage: 2,
      magicDamage: 6,
    },
    paladin: {
      maxHp: 60,
      accuracy: 7,
      dodge: 3,
      agility: 3,
      defense: 6,
      resistance: 2,
      range: 1,
      damageType: "physical" as const,
      damageMultiplier: 0.65,
      physicalDamage: 4,
      magicDamage: 0,
    },
    warrior: {
      maxHp: 48,
      accuracy: 8,
      dodge: 4,
      agility: 5,
      damageMultiplier: 1,
      physicalDamage: 7,
      magicDamage: 0,
      defense: 3,
      resistance: 1,
      range: 1,
      damageType: "physical" as const,
    },
    mage: {
      maxHp: 32,
      accuracy: 8,
      dodge: 4,
      agility: 4,
      defense: 1,
      resistance: 6,
      range: 2,
      damageType: "magic" as const,
      damageMultiplier: 1.35,
      physicalDamage: 1,
      magicDamage: 9,
    },
    archer: {
      maxHp: 34,
      accuracy: 9,
      dodge: 6,
      agility: 7,
      defense: 1,
      resistance: 2,
      range: 3,
      damageType: "physical" as const,
      damageMultiplier: 1.2,
      physicalDamage: 8,
      magicDamage: 0,
    },
  },
  map: {
    minX: -21,
    minY: -21,
    width: 58,
    height: 70,
    terrain: courtyardTerrain,
    walls: courtyardCollision.map(({ x, y }) => ({ x, y })),
    spawns: courtyardSpawns.map(({ x, y }) => ({ x, y })),
  },
  enemies: enemyPlacements.map(({ archetypeId, x, y, id }) =>
    spawnEnemy(archetypeId, x, y, id),
  ),
  // Jefe de prueba. Se incorpora al encuentro solo al activar el último pilar.
  finalBoss: {
    id: "final-boss",
    archetypeId: "final-boss",
    name: "Rey de los Goblins",
    maxHp: 100,
    hp: 100,
    defense: 3,
    resistance: 2,
    accuracy: 6,
    dodge: 3,
    agility: 3,
    range: 2,
    movement: 2,
  },
  // Fixture provisional; la serpiente usa un marcador hasta recibir arte propio.
  chestSnake: {
    archetypeId: "snake",
    ...enemyRecipes.snake,
    hp: enemyRecipes.snake.maxHp,
  },
  chests: courtyardChests.map((chest) => ({ ...chest, opened: false })),
  // Bases de las cinco columnas intactas del fondo de las ruinas.
  interactables: [
    ...courtyardInteractables,
    ...[
      { x: 5, y: 1 },
      { x: 23, y: 1 },
      // Los dos pilares del este se activan desde el camino, junto al muro.
      { x: 22, y: 22 },
      { x: 23, y: 30 },
      { x: 6, y: 30 },
    ].map((position, index) => ({
      ...position,
      id: `pillar-${index + 1}`,
      name: `Pilar ${index + 1}`,
      kind: "pillar" as const,
      itemDefinition: "",
    })),
  ].map((object) => ({
    ...object,
    used: false,
  })),
  zones: [
    {
      id: "fountain",
      name: "Fuente del viajero",
      x: 6,
      y: 8,
      kind: "fountain" as const,
    },
    {
      id: "exit",
      name: "Puerta del umbral",
      x: 8,
      y: 1,
      kind: "exit" as const,
    },
  ],
  items: itemDefinitions,
  starterItems,
  levelGear,
  treasureVariants,
  legacyClassItems,
  resource: {
    max: 300,
    initial: 100,
    basicGain: 100,
    specialCost: 100,
    ultimateCost: 300,
    specialMultiplier: 1.5,
    ultimateMultiplier: 2.5,
  },
  policies: {
    distance: "manhattan",
    rounding: "floor",
    minimumDamage: 0,
    interactConsumesAction: true,
    equipConsumesAction: true,
    chestLootAfterClearOnly: false,
  } as const,
};

// Curvas provisionales de la campaña. Los incrementos se aplican antes del equipo.
// El nivel 1 usa exactamente las cifras del fixture actual.
export const classGrowth = {
  necromancer: {
    maxHp: 4,
    accuracy: 0.4,
    dodge: 0.35,
    agility: 0.4,
    defense: 0.25,
    resistance: 0.65,
    physicalDamage: 0.1,
    magicDamage: 0.65,
  },
  druid: {
    maxHp: 5,
    accuracy: 0.4,
    dodge: 0.3,
    agility: 0.4,
    defense: 0.3,
    resistance: 0.6,
    physicalDamage: 0.1,
    magicDamage: 0.6,
  },
  bard: {
    maxHp: 4,
    accuracy: 0.35,
    dodge: 0.55,
    agility: 0.5,
    defense: 0.3,
    resistance: 0.4,
    physicalDamage: 0.15,
    magicDamage: 0.65,
  },
  paladin: {
    maxHp: 8,
    accuracy: 0.35,
    dodge: 0.2,
    agility: 0.2,
    defense: 0.8,
    resistance: 0.4,
    physicalDamage: 0.35,
    magicDamage: 0,
  },
  warrior: {
    maxHp: 6,
    accuracy: 0.5,
    dodge: 0.4,
    agility: 0.5,
    defense: 0.45,
    resistance: 0.2,
    physicalDamage: 0.75,
    magicDamage: 0,
  },
  mage: {
    maxHp: 4,
    accuracy: 0.5,
    dodge: 0.3,
    agility: 0.3,
    defense: 0.2,
    resistance: 0.75,
    physicalDamage: 0.1,
    magicDamage: 0.8,
  },
  archer: {
    maxHp: 4,
    accuracy: 0.65,
    dodge: 0.6,
    agility: 0.7,
    defense: 0.2,
    resistance: 0.3,
    physicalDamage: 0.7,
    magicDamage: 0,
  },
} as const;

export function statsAtLevel(
  classId: keyof typeof basePrototype.classes,
  level: number,
) {
  if (!Number.isInteger(level) || level < 1)
    throw new RangeError("Nivel inválido");
  const base = basePrototype.classes[classId];
  const growth = classGrowth[classId];
  const score = (key: Exclude<keyof typeof growth, "maxHp">) =>
    Math.min(10, base[key] + Math.floor((level - 1) * growth[key]));
  const damageKey =
    base.damageType === "magic" ? "magicDamage" : "physicalDamage";
  return {
    ...base,
    maxHp: base.maxHp + (level - 1) * growth.maxHp,
    accuracy: score("accuracy"),
    dodge: score("dodge"),
    agility: score("agility"),
    defense: score("defense"),
    resistance: score("resistance"),
    physicalDamage: score("physicalDamage"),
    magicDamage: score("magicDamage"),
    damageMultiplier:
      score(damageKey) === base[damageKey]
        ? base.damageMultiplier
        : (base.damageMultiplier * score(damageKey)) / base[damageKey],
  };
}

function levelsFor(id: keyof typeof basePrototype.classes) {
  return levelThresholds.map((_, index) => statsAtLevel(id, index + 1));
}

export const prototype = {
  ...basePrototype,
  enemyVariants,
  roadPrices,
  treasureCoins,
  progression: {
    levelThresholds,
    talentTrees,
    rewards: { enemy: 25, sentinel: 50, boss: 100, pillar: 25 },
    levels: {
      paladin: levelsFor("paladin"),
      warrior: levelsFor("warrior"),
      mage: levelsFor("mage"),
      archer: levelsFor("archer"),
      druid: levelsFor("druid"),
      bard: levelsFor("bard"),
      necromancer: levelsFor("necromancer"),
    },
  },
};
