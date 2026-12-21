// Variantes de expedición. Conservan los PV, la técnica y el arte de su familia.
// Solo se reemplazan los atributos indicados de la plantilla.
export const enemyVariants = {
  sentinel: {
    name: "Centinela de granito",
    defense: 4,
    resistance: 0,
    dodge: 1,
  },
  goblin: { name: "Goblin cuchillero", movement: 2, defense: 0, dodge: 3 },
  "goblin-archer": { name: "Ballestero goblin", range: 4, dodge: 2 },
  wisp: { name: "Eco del vendaval", movement: 2, resistance: 1 },

  "crystal-guardian": { name: "Guardián de nácar", defense: 4, resistance: 6 },
  "moon-specter": { name: "Sombra de la marea", movement: 2, dodge: 7 },
  "abyss-siren": { name: "Sirena de la bruma", range: 4, resistance: 2 },
  "cursed-willow": { name: "Sauce espinoso", range: 4, defense: 2 },

  "iron-warden": { name: "Custodio de escoria", movement: 1, resistance: 7 },
  "ash-miner": { name: "Buscador de azufre", movement: 4, defense: 3 },
  "lava-imp": { name: "Diablillo de hollín", range: 4, movement: 1 },
  "ember-smith": { name: "Forjador de cadenas", range: 3, resistance: 4 },
};
