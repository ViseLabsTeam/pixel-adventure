// Catálogo público de la demo. Los requisitos se leen de arriba hacia abajo.
export const levelThresholds = [0, 50, 125, 225, 350, 500] as const;

function talent<K extends string>(
  id: string,
  name: string,
  description: string,
  effect: K,
  value: number,
) {
  return { id, name, description, effect, value };
}

export const talentTrees = {
  druid: [
    {
      name: "Arboleda",
      nodes: [
        talent(
          "corteza",
          "Corteza",
          "+8 de vida máxima y recuperás 8 de vida.",
          "maxHp",
          8,
        ),
        talent(
          "resina",
          "Resina",
          "+2 de resistencia mágica.",
          "resistance",
          2,
        ),
        talent(
          "primavera",
          "Primavera",
          "Florecer eterno restaura hasta 5 de vida extra por personaje.",
          "support",
          5,
        ),
      ],
    },
    {
      name: "Zarzal",
      nodes: [
        talent(
          "aguijon",
          "Aguijón",
          "+2 de daño con Espina silvestre.",
          "basic",
          2,
        ),
        talent(
          "zarzas",
          "Zarzas",
          "+4 de daño con Raíces ancestrales.",
          "special",
          4,
        ),
        talent(
          "savia-brava",
          "Savia brava",
          "+6 de daño con Florecer eterno.",
          "ultimate",
          6,
        ),
      ],
    },
  ],
  bard: [
    {
      name: "Trova",
      nodes: [
        talent(
          "gira",
          "De gira",
          "+6 de vida máxima y recuperás 6 de vida.",
          "maxHp",
          6,
        ),
        talent("compas", "A compás", "+1 de esquive.", "dodge", 1),
        talent(
          "bis",
          "Bis",
          "Himno de valor otorga 25 de recurso extra a cada aliado.",
          "support",
          25,
        ),
      ],
    },
    {
      name: "Tormenta sonora",
      nodes: [
        talent(
          "pua",
          "Púa de plata",
          "+2 de daño con Nota punzante.",
          "basic",
          2,
        ),
        talent(
          "crescendo",
          "Crescendo",
          "+4 de daño con Himno de valor.",
          "special",
          4,
        ),
        talent(
          "reverberacion",
          "Reverberación",
          "+4 de daño con Acorde de trueno.",
          "ultimate",
          4,
        ),
      ],
    },
  ],
  paladin: [
    {
      name: "Bastión",
      nodes: [
        talent(
          "vigor-sagrado",
          "Vigor sagrado",
          "+10 de vida máxima y recuperás 10 de vida.",
          "maxHp",
          10,
        ),
        talent(
          "sello-de-luz",
          "Sello de luz",
          "+2 de resistencia mágica.",
          "resistance",
          2,
        ),
        talent(
          "consuelo",
          "Consuelo",
          "Impacto consagrado también cura hasta 6 de vida a cada personaje protegido.",
          "wardHealing",
          6,
        ),
      ],
    },
    {
      name: "Justicia",
      nodes: [
        talent(
          "escudo-ferrado",
          "Escudo ferrado",
          "+2 de daño con Golpe de escudo.",
          "basic",
          2,
        ),
        talent(
          "represalia",
          "Represalia",
          "+4 de daño al contraatacar.",
          "counter",
          4,
        ),
        talent(
          "veredicto",
          "Veredicto",
          "+5 de daño a cada enemigo alcanzado por Juicio del guardián.",
          "ultimate",
          5,
        ),
      ],
    },
  ],
  warrior: [
    {
      name: "Acero",
      nodes: [
        talent(
          "filo-afilado",
          "Filo afilado",
          "+2 de daño con Corte de espada.",
          "basic",
          2,
        ),
        talent(
          "revancha",
          "Revancha",
          "+4 de daño al contraatacar.",
          "counter",
          4,
        ),
        talent(
          "partemallas",
          "Partemallas",
          "+6 de daño con Corte furioso.",
          "special",
          6,
        ),
      ],
    },
    {
      name: "Fragua",
      nodes: [
        talent(
          "temple",
          "Temple",
          "+8 de vida máxima y recuperás 8 de vida.",
          "maxHp",
          8,
        ),
        talent("coraza", "Coraza", "+2 de defensa física.", "defense", 2),
        talent(
          "magma",
          "Magma",
          "Los enemigos que entran en tu fisura reciben 6 de daño en vez de 3.",
          "fissure",
          3,
        ),
      ],
    },
  ],
  mage: [
    {
      name: "Elementos",
      nodes: [
        talent("ascua", "Ascua", "+2 de daño con Descarga arcana.", "basic", 2),
        talent(
          "hielo-negro",
          "Hielo negro",
          "+4 de daño con Lanza de hielo.",
          "special",
          4,
        ),
        talent(
          "catalizador",
          "Catalizador",
          "+4 de daño directo al provocar una reacción elemental.",
          "reaction",
          4,
        ),
      ],
    },
    {
      name: "Tormenta",
      nodes: [
        talent(
          "manto",
          "Manto",
          "+6 de vida máxima y recuperás 6 de vida.",
          "maxHp",
          6,
        ),
        talent("centella", "Centella", "+1 de esquive.", "dodge", 1),
        talent(
          "alta-tension",
          "Alta tensión",
          "Cada salto de Sobrecarga arcana suma 2 de daño acumulativo. El primer salto suma 2, el segundo 4 y el tercero 6.",
          "jump",
          2,
        ),
      ],
    },
  ],
  archer: [
    {
      name: "Cacería",
      nodes: [
        talent(
          "punta-de-acero",
          "Punta de acero",
          "+2 de daño con Disparo certero.",
          "basic",
          2,
        ),
        talent(
          "aljaba",
          "Aljaba",
          "+6 de daño total con Disparo triple.",
          "special",
          6,
        ),
        talent(
          "perforacion",
          "Perforación",
          "+5 de daño a los objetivos secundarios de Flecha del firmamento.",
          "secondary",
          5,
        ),
      ],
    },
    {
      name: "Acecho",
      nodes: [
        talent("paso-ligero", "Paso ligero", "+1 de esquive.", "dodge", 1),
        talent(
          "cuero-curtido",
          "Cuero curtido",
          "+2 de defensa física.",
          "defense",
          2,
        ),
        talent(
          "tiro-instintivo",
          "Tiro instintivo",
          "+5 de daño al contraatacar.",
          "counter",
          5,
        ),
      ],
    },
  ],
} as const;
