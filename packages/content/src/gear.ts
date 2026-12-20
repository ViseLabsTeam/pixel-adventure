import type { ClassId } from "./public";

export const magicWeapon = (id: ClassId) =>
  id === "mage" || id === "druid" || id === "bard" || id === "necromancer";
const sets = {
  necromancer: {
    name: "Vigilia del osario",
    pieces: [
      "Capucha de luto",
      "Botas del sepulturero",
      "Sudario de medianoche",
      "Vara de hueso",
      "Cetro del osario",
      "Réquiem",
    ],
    two: { stat: "resistance", value: 1 },
    four: { stat: "magicDamage", value: 3 },
  },
  druid: {
    name: "Bosque primigenio",
    pieces: [
      "Tiara de rocío",
      "Botas de musgo",
      "Manto de hojas",
      "Vara de sauce",
      "Cayado de savia",
      "Raíz del mundo",
    ],
    two: { stat: "resistance", value: 1 },
    four: { stat: "magicDamage", value: 3 },
  },
  bard: {
    name: "Corte del ruiseñor",
    pieces: [
      "Sombrero de pluma",
      "Botas de danza",
      "Jubón del trovador",
      "Laúd de nogal",
      "Laúd de marfil",
      "Canto del alba",
    ],
    two: { stat: "dodge", value: 1 },
    four: { stat: "magicDamage", value: 3 },
  },
  paladin: {
    name: "Alba eterna",
    pieces: [
      "Yelmo del alba",
      "Botas del alba",
      "Coraza del alba",
      "Escudo solar",
      "Escudo del alba",
      "Sol invicto",
    ],
    two: { stat: "resistance", value: 2 },
    four: { stat: "defense", value: 3 },
  },
  warrior: {
    name: "Forja carmesí",
    pieces: [
      "Yelmo de brasas",
      "Botas de la forja",
      "Coraza carmesí",
      "Espada de brasas",
      "Espada de la forja",
      "Filo del volcán",
    ],
    two: { stat: "defense", value: 1 },
    four: { stat: "physicalDamage", value: 3 },
  },
  mage: {
    name: "Círculo astral",
    pieces: [
      "Diadema astral",
      "Botas astrales",
      "Túnica del círculo",
      "Bastón de luna",
      "Bastón astral",
      "Corazón de nova",
    ],
    two: { stat: "resistance", value: 1 },
    four: { stat: "magicDamage", value: 3 },
  },
  archer: {
    name: "Senda del tejo",
    pieces: [
      "Capucha del tejo",
      "Botas de la senda",
      "Jubón del tejo",
      "Arco del bosque",
      "Arco del tejo",
      "Viento del norte",
    ],
    two: { stat: "dodge", value: 1 },
    four: { stat: "physicalDamage", value: 3 },
  },
} as const;

const templates = [
  {
    key: "helm",
    slot: "helmet",
    rarity: "rare",
    defense: 2,
    resistance: 1,
    stat: "accuracy",
    power: 0,
  },
  {
    key: "boots",
    slot: "boots",
    rarity: "rare",
    defense: 1,
    resistance: 1,
    stat: "agility",
    power: 0,
  },
  {
    key: "chest",
    slot: "chest",
    rarity: "epic",
    defense: 3,
    resistance: 2,
    stat: "dodge",
    power: 0,
  },
  {
    key: "rare",
    slot: "weapon",
    rarity: "rare",
    defense: 0,
    resistance: 0,
    stat: "accuracy",
    power: 3,
  },
  {
    key: "epic",
    slot: "weapon",
    rarity: "epic",
    defense: 0,
    resistance: 0,
    stat: "accuracy",
    power: 4,
  },
  {
    key: "legendary",
    slot: "weapon",
    rarity: "legendary",
    defense: 0,
    resistance: 0,
    stat: "accuracy",
    power: 5,
  },
] as const;

export function classGear(id: ClassId) {
  const { name, pieces, two, four } = sets[id];
  const set = { id, name, two, four };
  const items = templates.map(
    ({ key, slot, rarity, defense, resistance, stat, power }, i) => ({
      key,
      definitionId: `${id}-set-${key}`,
      definition: {
        name: pieces[i],
        slot,
        allowedClasses: [id],
        defense,
        resistance,
        heal: 0,
        restoreResource: 0,
        ...(power
          ? magicWeapon(id)
            ? { magicDamage: power }
            : { physicalDamage: power }
          : {}),
        gear: {
          rarity,
          set,
          affix: { stat, value: rarity === "legendary" ? 2 : 1 },
        },
      },
    }),
  );
  return {
    items,
    rewards: items
      .filter((item) => item.key !== "rare")
      .map((item) => item.definitionId),
  };
}
export type Gear = ReturnType<
  typeof classGear
>["items"][number]["definition"]["gear"];
