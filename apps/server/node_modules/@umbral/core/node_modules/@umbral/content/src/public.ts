import actorRecipes from "../actor-recipes.json";
export { actorRecipes };
export { roadPrices, treasureCoins } from "./road-economy";
export { moonSanctuary } from "./moon-sanctuary";
export { moonEnemies, moonSkills, isMoonId, type MoonId } from "./moon-enemies";
export { moonSites, type MoonSiteKind } from "./moon-sites";
export { levelThresholds, talentTrees } from "./progression";
export const classes = {
  paladin: {
    name: "Paladín",
    title: "El juramento de hierro",
    description: "Su escudo abre camino donde otros retroceden.",
    color: "#e7c67b",
    portrait: "/assets/paladin/generated/portrait.png",
    idlePortrait: "/assets/paladin/generated/idle-portrait.webp",
    demoDamage: { physical: 4, magic: 0 },
    attack: "Golpe de escudo",
    range: 1,
  },
  warrior: {
    name: "Guerrero",
    title: "El filo incansable",
    description: "Acero, coraje y una razón para seguir luchando.",
    color: "#df896c",
    portrait: "/assets/guerrero/generated/portrait.png",
    idlePortrait: "/assets/guerrero/generated/idle-portrait.webp",
    demoDamage: { physical: 7, magic: 0 },
    attack: "Corte de espada",
    range: 1,
  },
  mage: {
    name: "Mago",
    title: "El guardián de la chispa",
    description: "Los antiguos secretos responden a su llamado.",
    color: "#aaa0e7",
    portrait: "/assets/mago/generated/portrait.png",
    idlePortrait: "/assets/mago/generated/idle-portrait.webp",
    demoDamage: { physical: 1, magic: 9 },
    attack: "Descarga arcana",
    range: 2,
  },
  archer: {
    name: "Arquera",
    title: "La mirada del bosque",
    description: "Cada flecha encuentra el camino entre las sombras.",
    color: "#a8d677",
    portrait: "/assets/arquera/generated/portrait.png",
    idlePortrait: "/assets/arquera/generated/idle-portrait.webp",
    demoDamage: { physical: 8, magic: 0 },
    attack: "Disparo certero",
    range: 3,
  },
  druid: {
    name: "Druida",
    title: "Elyra, guardiana del brote",
    description:
      "Enreda a los enemigos y devuelve vida al grupo con cada espina.",
    color: "#54e4b7",
    portrait: "/assets/druida/generated/portrait.png",
    idlePortrait: "/assets/druida/generated/idle-portrait.webp",
    demoDamage: { physical: 1, magic: 7 },
    attack: "Espina silvestre",
    range: 2,
  },
  bard: {
    name: "Bardo",
    title: "El trovador del trueno",
    description:
      "Su laúd inspira a los aliados y aturde a los enemigos con un acorde.",
    color: "#ffaf62",
    portrait: "/assets/bardo/generated/portrait.png",
    idlePortrait: "/assets/bardo/generated/idle-portrait.webp",
    demoDamage: { physical: 2, magic: 6 },
    attack: "Nota punzante",
    range: 2,
  },
  necromancer: {
    name: "Nigromante",
    title: "El custodio de las ánimas",
    description:
      "Convoca a los caídos para que luchen a su lado y le devuelvan la vida al partir.",
    color: "#d69aff",
    portrait: "/assets/nigromante/generated/portrait.png",
    idlePortrait: "/assets/nigromante/generated/idle-portrait.webp",
    demoDamage: { physical: 1, magic: 7 },
    attack: "Dardo fúnebre",
    range: 2,
  },
} as const;
export type ClassId = keyof typeof classes;
export const equipmentSlots = {
  helmet: "Casco",
  chest: "Pechera",
  weapon: "Arma",
  boots: "Botas",
} as const;
export const guide = {
  name: "El Anfitrión",
  portrait: "/assets/maestro/maestro_de_seremonias.png",
  backdrop: "/assets/maestro/maestro2.PNG",
};

export const resources = {
  paladin: { name: "Fe", color: "#e6bd52" },
  warrior: { name: "Furia", color: "#e45c58" },
  mage: { name: "Maná", color: "#65bdf4" },
  archer: { name: "Enfoque", color: "#acdb76" },
  druid: { name: "Savia", color: "#54e4b7" },
  bard: { name: "Inspiración", color: "#ffaf62" },
  necromancer: { name: "Ánima", color: "#ce93ff" },
} as const;
export const abilities = {
  paladin: { special: "Impacto consagrado", ultimate: "Juicio del guardián" },
  warrior: { special: "Corte furioso", ultimate: "Furia desatada" },
  mage: { special: "Lanza de hielo", ultimate: "Sobrecarga arcana" },
  archer: { special: "Disparo triple", ultimate: "Flecha del firmamento" },
  druid: { special: "Raíces ancestrales", ultimate: "Florecer eterno" },
  bard: { special: "Himno de valor", ultimate: "Acorde de trueno" },
  necromancer: {
    special: "Alzar a los caídos",
    ultimate: "Legión de ultratumba",
  },
} as const;

export { animationTimings, movementStepMs } from "./animation-timings";
export { diceTimings } from "./dice-timings";
export { courtyardSpawns } from "./courtyard-spawns";
export const animationGraceMs = 300;
export const combatPresentation = {
  rollResultMs: 1250,
  counterMs: 900,
  counterImpactMs: 300,
  resultMs: 650,
  lingerMs: 450,
  get totalMs() {
    return this.resultMs + this.lingerMs;
  },
} as const;
