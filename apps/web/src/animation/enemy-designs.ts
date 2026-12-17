import { drawChestSnake } from "./chest-snake";
import { drawEcho } from "./echo";
import { drawGoblinKing } from "./goblin-king";
import { drawSentinel } from "./sentinel";
import { moonEnemy } from "./moon-enemies";

export const designs = {
  "moon-specter": {
    name: "Espectro lunar",
    draw: moonEnemy("specter"),
    range: 1,
    move: "Teletransporte",
    attack: "Garra espectral",
  },
  "crystal-guardian": {
    name: "Guardián de cristal",
    draw: moonEnemy("guardian"),
    range: 1,
    move: "Marcha",
    attack: "Golpe de cristal",
  },
  "abyss-siren": {
    name: "Sirena abisal",
    draw: moonEnemy("siren"),
    range: 3,
    move: "Deslizamiento",
    attack: "Onda de atracción",
  },
  "cursed-willow": {
    name: "Sauce maldito",
    draw: moonEnemy("willow"),
    range: 3,
    move: "Marcha de raíces",
    attack: "Raíces malditas",
  },
  selene: {
    name: "Selene, reina del eclipse",
    draw: moonEnemy("selene"),
    range: 3,
    move: "Vuelo",
    attack: "Eclipse lunar",
  },
  sentinel: {
    name: "Centinela del umbral",
    draw: drawSentinel,
    range: 1,
    move: "Marcha",
    attack: "Golpe de escudo",
  },
  snake: {
    name: "Serpiente del cofre",
    draw: drawChestSnake,
    range: 1,
    move: "Deslizamiento",
    attack: "Mordida",
  },
  wisp: {
    name: "Eco errante",
    draw: drawEcho,
    range: 2,
    move: "Vuelo",
    attack: "Orbe espectral",
  },
  "final-boss": {
    name: "Rey de los Goblins",
    draw: drawGoblinKing,
    range: 2,
    move: "Marcha",
    attack: "Onda del cetro",
  },
};
export type DesignId = keyof typeof designs;
export function hasDesign(id: string): id is DesignId {
  return Object.hasOwn(designs, id);
}
export function drawDesign(
  canvas: HTMLCanvasElement,
  id: DesignId,
  action: string,
  ms: number,
  target: { x: number; y: number },
  effects: boolean,
  phase: 1 | 2 | 3 = 1,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.imageSmoothingEnabled = false;
  designs[id].draw(
    ctx,
    action,
    ms,
    (target.x - 4) * 70,
    (target.y - 2) * 70,
    effects,
    true,
    false,
    phase,
  );
  ctx.restore();
}
