// Parámetros de prueba del Santuario. Las apariciones tienen identidades
// independientes del arquetipo para el guardado y la selección de objetivos.
const roster = {
  "moon-specter": {
    name: "Espectro lunar",
    maxHp: 25,
    defense: 2,
    resistance: 5,
    accuracy: 7,
    agility: 6,
    dodge: 5,
    range: 1,
    movement: 3,
  },
  "crystal-guardian": {
    name: "Guardián de cristal",
    maxHp: 46,
    defense: 6,
    resistance: 3,
    accuracy: 6,
    agility: 1,
    dodge: 1,
    range: 1,
    movement: 1,
  },
  "abyss-siren": {
    name: "Sirena abisal",
    maxHp: 27,
    defense: 2,
    resistance: 4,
    accuracy: 7,
    agility: 4,
    dodge: 4,
    range: 3,
    movement: 1,
  },
  "cursed-willow": {
    name: "Sauce maldito",
    maxHp: 38,
    defense: 4,
    resistance: 2,
    accuracy: 7,
    agility: 0,
    dodge: 0,
    range: 3,
    movement: 0,
  },
  selene: {
    name: "Selene, reina del eclipse",
    maxHp: 156,
    defense: 5,
    resistance: 6,
    accuracy: 8,
    agility: 5,
    dodge: 5,
    range: 3,
    movement: 2,
  },
};
export type MoonId = keyof typeof roster;
export const moonSkills: Record<MoonId, string> = {
  "moon-specter":
    "Se teletransporta hasta tres pasos por un camino libre y ataca cuerpo a cuerpo con daño mágico.",
  "crystal-guardian":
    "Devuelve al lanzador el 25 % de la vida perdida por un golpe mágico directo, redondeado hacia arriba.",
  "abyss-siren":
    "Su canto causa daño mágico y te atrae una casilla si hay un paso libre hacia ella.",
  "cursed-willow":
    "Permanece fijo. Si sus raíces te dañan, no podés moverte en tu próximo turno. Conservás tu acción.",
  selene:
    "Lanza magia lunar. Al perder un tercio de su vida, el golpe también alcanza a los aliados a un paso del blanco. Al perder dos tercios, el radio sube a dos pasos. El área causa la mitad del daño.",
};
const placements: [MoonId, number, number][] = [
  ["moon-specter", 21, 37],
  ["crystal-guardian", 12, 42],
  ["abyss-siren", 32, 42],
  ["cursed-willow", 10, 34],
  ["moon-specter", 34, 32],
  ["crystal-guardian", 22, 33],
  ["abyss-siren", 19, 27],
  ["cursed-willow", 25, 25],
  ["moon-specter", 6, 25],
  ["crystal-guardian", 35, 21],
  ["abyss-siren", 6, 13],
  ["cursed-willow", 35, 12],
  ["moon-specter", 21, 17],
  ["crystal-guardian", 17, 11],
  ["abyss-siren", 26, 10],
  ["selene", 21, 9],
];
export const moonEnemies = placements.map(([archetypeId, x, y]) => ({
  ...roster[archetypeId],
  id: archetypeId === "selene" ? "selene" : `${archetypeId}-${x}-${y}`,
  archetypeId,
  x,
  y,
  hp: roster[archetypeId].maxHp,
}));
export function isMoonId(id: string): id is MoonId {
  return Object.hasOwn(roster, id);
}
