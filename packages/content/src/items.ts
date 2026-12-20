import { classGear, magicWeapon, type Gear } from "./gear";
import type { ClassId } from "./public";
type Slot = "helmet" | "chest" | "weapon" | "boots" | "gloves" | "pants";
const classIds: ClassId[] = [
  "paladin",
  "warrior",
  "mage",
  "archer",
  "druid",
  "bard",
  "necromancer",
];
const labels = {
  druid: "druida",
  bard: "bardo",
  necromancer: "nigromante",
  paladin: "paladín",
  warrior: "guerrero",
  mage: "mago",
  archer: "arquera",
};
interface Definition {
  gear?: Gear;
  name: string;
  slot: Slot | null;
  allowedClasses: ClassId[];
  defense: number;
  resistance: number;
  heal: number;
  restoreResource: number;
  physicalDamage?: number;
  magicDamage?: number;
}
const bases: {
  id: string;
  owner: ClassId;
  name: string;
  slot: Slot;
  defense: number;
  resistance: number;
}[] = [
  {
    id: "iron-helmet",
    owner: "paladin",
    name: "Yelmo de hierro",
    slot: "helmet",
    defense: 2,
    resistance: 0,
  },
  {
    id: "cloth-gloves",
    owner: "mage",
    name: "Guantes del eco",
    slot: "gloves",
    defense: 0,
    resistance: 2,
  },
  {
    id: "travel-pants",
    owner: "warrior",
    name: "Pantalones de viaje",
    slot: "pants",
    defense: 1,
    resistance: 0,
  },
  {
    id: "travel-boots",
    owner: "paladin",
    name: "Botas de viaje",
    slot: "boots",
    defense: 1,
    resistance: 0,
  },
  {
    id: "paladin-shield",
    owner: "paladin",
    name: "Escudo de paladín",
    slot: "weapon",
    defense: 0,
    resistance: 0,
  },
  {
    id: "old-chestplate",
    owner: "paladin",
    name: "Pechera antigua",
    slot: "chest",
    defense: 2,
    resistance: 1,
  },
];
const slotNames = {
  helmet: "Casco",
  chest: "Pechera",
  boots: "Botas",
  gloves: "Guantes",
  pants: "Pantalones",
  weapon: "Arma",
};
const weapons = {
  druid: "Cayado de avellano",
  bard: "Laúd de viaje",
  necromancer: "Báculo de calavera",
  paladin: "Escudo de paladín",
  warrior: "Espada de guerrero",
  mage: "Bastón de mago",
  archer: "Arco de arquera",
};
const weaponIds = {
  druid: "druid-staff",
  bard: "bard-lute",
  necromancer: "necromancer-staff",
  paladin: "paladin-shield",
  warrior: "warrior-sword",
  mage: "mage-staff",
  archer: "archer-bow",
};
export const itemDefinitions: Record<string, Definition> = {
  tonic: {
    name: "Tónico de furia",
    slot: null,
    allowedClasses: [...classIds],
    defense: 0,
    resistance: 0,
    heal: 6,
    restoreResource: 0,
  },
  cleanse: {
    name: "Elixir puro",
    slot: null,
    allowedClasses: [...classIds],
    defense: 0,
    resistance: 0,
    heal: 8,
    restoreResource: 0,
  },
  potion: {
    name: "Poción menor",
    slot: null,
    allowedClasses: [...classIds],
    defense: 0,
    resistance: 0,
    heal: 12,
    restoreResource: 100,
  },
};
export const legacyClassItems = Object.fromEntries(
  classIds.map((id) => [id, {}]),
) as Record<ClassId, Record<string, string>>;
export const levelGear = {} as Record<ClassId, string[]>;
// La primera definición de cada grupo conserva las piezas de partidas previas.
// Las otras dos mantienen la potencia de su sala y cambian el atributo extra.
export const treasureVariants: Record<string, string[]> = {};
const inscriptions = [
  ["accuracy", "Puntería"],
  ["agility", "Celeridad"],
  ["dodge", "Evasión"],
] as const;
const infernalWeapons = {
  druid: "Báculo de la flor de ceniza",
  bard: "Laúd del último volcán",
  necromancer: "Cetro de la pira eterna",
  warrior: "Mandoble de Varkhul",
  mage: "Cetro del sol cautivo",
  archer: "Arco de la caldera",
  paladin: "Égida de obsidiana",
};
for (const id of classIds) {
  const { items, rewards } = classGear(id);
  for (const { definitionId, definition } of items)
    itemDefinitions[definitionId] = definition;
  levelGear[id] = rewards;
  const helm = itemDefinitions[id + "-set-helm"];
  const weapon = itemDefinitions[id + "-set-legendary"];
  itemDefinitions[id + "-set-crown"] = {
    ...helm,
    name: "Corona lunar de " + labels[id],
    defense: 3,
    resistance: 3,
    gear: { ...helm.gear!, rarity: "epic" },
  };
  itemDefinitions[id + "-set-eclipse"] = {
    ...weapon,
    name: weapon.name + " del eclipse",
    ...(magicWeapon(id) ? { magicDamage: 7 } : { physicalDamage: 7 }),
  };
  itemDefinitions[id + "-set-gauntlets"] = {
    ...helm,
    slot: "gloves",
    name: "Guantes de escoria de " + labels[id],
    defense: 2,
    resistance: 3,
    gear: { ...helm.gear!, rarity: "epic" },
  };
  itemDefinitions[id + "-set-greaves"] = {
    ...helm,
    slot: "pants",
    name: "Grebas ígneas de " + labels[id],
    defense: 3,
    resistance: 2,
    gear: { ...helm.gear!, rarity: "epic" },
  };
  itemDefinitions[id + "-set-inferno"] = {
    ...weapon,
    name: infernalWeapons[id],
    ...(magicWeapon(id) ? { magicDamage: 10 } : { physicalDamage: 10 }),
  };
  for (const key of [
    "helm",
    "boots",
    "legendary",
    "chest",
    "crown",
    "eclipse",
    "gauntlets",
    "greaves",
    "inferno",
  ]) {
    const baseId = id + "-set-" + key;
    const base = itemDefinitions[baseId];
    const gear = base.gear!;
    const variants = [baseId];
    for (const [stat, inscription] of inscriptions) {
      if (stat === gear.affix.stat) continue;
      const variantId = `treasure-${baseId}-${stat}`;
      itemDefinitions[variantId] = {
        ...base,
        name: `${base.name} · ${inscription}`,
        gear: { ...gear, affix: { ...gear.affix, stat } },
      };
      variants.push(variantId);
    }
    treasureVariants[baseId] = variants;
  }
}
for (const base of bases)
  for (const classId of classIds) {
    const id =
      classId === base.owner
        ? base.id
        : base.slot === "weapon"
          ? weaponIds[classId]
          : `${classId}-${base.id}`;
    legacyClassItems[classId][base.id] = id;
    itemDefinitions[id] = {
      name:
        classId === base.owner
          ? base.name
          : base.slot === "weapon"
            ? weapons[classId]
            : `${slotNames[base.slot]} de ${labels[classId]}`,
      slot: base.slot,
      allowedClasses: [classId],
      defense: base.defense,
      resistance: base.resistance,
      heal: 0,
      restoreResource: 0,
      ...(base.slot === "weapon"
        ? magicWeapon(classId)
          ? { magicDamage: 2 }
          : { physicalDamage: 2 }
        : {}),
    };
  }
for (const classId of classIds)
  legacyClassItems[classId]["rusty-sword"] = weaponIds[classId];
export const starterItems = Object.fromEntries(
  classIds.map((classId) => [
    classId,
    [
      "potion",
      ...["travel-boots", "paladin-shield", "old-chestplate"].map(
        (id) => legacyClassItems[classId][id],
      ),
    ],
  ]),
) as Record<ClassId, string[]>;
