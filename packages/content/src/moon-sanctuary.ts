import plan from "../moon-sanctuary.json";

// El piso, los puentes y las escaleras usan exactamente la misma máscara
// que el fondo generado. La fuente se visita desde la losa a sus pies.
export const moonSanctuary = {
  name: plan.name,
  width: plan.grid[0].length,
  height: plan.grid.length,
  tileSize: plan.tileSize,
  image: "/assets/mapas/generated/moon-sanctuary.png",
  terrain: plan.grid.map((row) =>
    row.replace(/[~#o]/g, "0").replace(/[.+*=]/g, "1"),
  ),
  spawns: [...plan.spawns, { x: 18, y: 45 }, { x: 24, y: 45 }],
  exit: plan.exit,
  fountain: plan.fountain,
};
