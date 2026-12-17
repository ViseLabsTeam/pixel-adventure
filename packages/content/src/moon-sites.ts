import { moonSanctuary } from "./moon-sanctuary";

const sites = {
  chest: {
    name: "Cofre lunar",
    description:
      "Al abrirlo podés encontrar un arma de tu clase, una poción o una serpiente. Si no hay espacio, el botín queda en el cofre.",
  },
  lotus: {
    name: "Loto de rocío",
    description:
      "Recogé una poción menor. Necesitás un espacio de poción libre.",
  },
  fountain: {
    name: "Fuente de loto",
    description:
      "Recuperá hasta 8 PV. Cada viajero puede beber una vez en el Santuario.",
  },
  reviver: {
    name: "Altar de las almas",
    description:
      "Revive a todos los compañeros caídos con 1 PV junto al altar. Un uso para todo el grupo.",
  },
  obelisk: {
    name: "Obelisco de marea",
    description:
      "Recuperá hasta 100 de tu recurso de clase. Cada obelisco tiene una sola carga para todo el grupo.",
  },
};
export type MoonSiteKind = keyof typeof sites;
function site(kind: MoonSiteKind, x: number, y: number) {
  return { id: `moon-${kind}-${x}-${y}`, kind, x, y, ...sites[kind] };
}

// El mapa público permite planificar rutas sin publicar resultados ni botín.
export const moonSites = [
  site("chest", 13, 35),
  site("chest", 35, 40),
  site("chest", 4, 27),
  site("chest", 37, 13),
  site("chest", 7, 11),
  site("lotus", 19, 44),
  site("lotus", 9, 32),
  site("lotus", 38, 29),
  site("lotus", 22, 15),
  site("reviver", 21, 34),
  site("obelisk", 17, 21),
  site("obelisk", 25, 21),
  site("fountain", moonSanctuary.fountain.x, moonSanctuary.fountain.y),
];
