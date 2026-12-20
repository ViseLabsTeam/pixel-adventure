import type Phaser from "phaser";
import type { EnemyView } from "@umbral/protocol";
import { tileCenter } from "./camera-geometry";
import { soul } from "./spirit-fx";

const relics = {
  bones: [
    "..ss....kkk....",
    ".....kkkbbbkk..",
    ".ss.kbbbwwwbbk.",
    "...skbbkkbbkkk.",
    ".s..kbbkkbbkkk.",
    "...sskkbbkbbk..",
    ".....skkbkbkk..",
    "...ss..kkkkk...",
  ],
  goblin: [
    ".....kkkkk.....",
    "...kkggglgkk...",
    "k.kgglllggggk.k",
    "kgkgggggggggkgk",
    ".kgkgggggggkgk.",
    "..kkggkkkkgkk..",
    "...kkbkbbbkk...",
    "...sskbbwbk....",
    ".....skkkk.....",
  ],
  crown: [
    "...y...w...y...",
    "...oy.oyo.yo...",
    "...oyyyoyyyo...",
    "..koyrwyryyok..",
    "....ooyyyook...",
    ".kkk.kkkkk..kk.",
    "sbbkk....kkbbs.",
    ".skkkbbbbkkks..",
  ],
  crystal: [
    ".......c.......",
    "......cwc......",
    "...c..cfwc.....",
    "..cwc.cfwc..cc.",
    "...fc.cffccwcf.",
    ".ccff.fff.cff..",
    "..ffkkkkff..fc.",
    "...s...ff..s...",
  ],
  plate: [
    ".....kkkkk.....",
    "...kkmmwwmkk...",
    "..kmmwwmmmmmk..",
    "..kmmoooommmk..",
    "..kmkkkkkkkmk..",
    "...kmmkmkmmk...",
    "....kmkmkmk....",
    ".ss..kkkkk...s.",
  ],
  ash: [
    "...o...........",
    "......y...r....",
    "..r..kko...kk..",
    "...kkmko.kkrkk.",
    "..kmkrkkrkmkk..",
    ".kkkkoyrkkorkk.",
    "....rkkk.kko...",
    "..k....o....r..",
  ],
  root: [
    "..l......gg....",
    ".ggo...go..o..g",
    "....o..o...oggg",
    "..g..o.o..o....",
    "....koyyoook...",
    "..kooyybookok..",
    ".okkkobbokkooo.",
    "....kkook..kk..",
  ],
  snake: [
    "....kkkkkk.....",
    "..kkgglllgkk...",
    ".kgkk....kgk...",
    ".kgkk.kkkgk.k..",
    "..kgggggggkgk..",
    "...kkkkkkkglk..",
    "....kglggggk...",
    "....kbbkkkk....",
  ],
  hat: [
    ".....kkkkkk....",
    ".....kffkfk....",
    ".....kffkfk....",
    ".....krryrk....",
    "..kkkkkkkkkkk..",
    "...fffffff...w.",
    ".wb..kkk..wbrb.",
    ".brb...s..bwb..",
  ],
};
const colors: Record<string, number> = {
  k: 0x201721,
  s: 0x594c40,
  b: 0xceba8e,
  w: 0xffebbe,
  g: 0x72914a,
  l: 0xb7c971,
  c: 0x71e3da,
  f: 0x694e92,
  m: 0x819499,
  r: 0xb43d35,
  o: 0xa36131,
  y: 0xfbd068,
};
const shapes: Record<string, keyof typeof relics> = {
  goblin: "goblin",
  "goblin-archer": "goblin",
  sentinel: "plate",
  "final-boss": "crown",
  snake: "snake",
  wisp: "crystal",
  "moon-specter": "crystal",
  "abyss-siren": "crystal",
  "cursed-willow": "root",
  "crystal-guardian": "crystal",
  selene: "crown",
  "ash-miner": "plate",
  "lava-imp": "ash",
  "iron-warden": "plate",
  "ember-smith": "ash",
  varkhul: "crown",
  host: "hat",
};

// El enemigo ya conserva su id y posición al morir. El momento visible se
// toma de la barra de vida para no anticipar el resultado de una tirada.
export function fallenEnemies(
  enemies: EnemyView[],
  hp: ReadonlyMap<string, number>,
) {
  return enemies.filter((e) => (hp.get(e.id) ?? e.hp) <= 0);
}

export function drawRemains(
  g: Phaser.GameObjects.Graphics,
  enemies: EnemyView[],
  hp: ReadonlyMap<string, number>,
) {
  g.clear();
  const occupied = new Set<string>();
  for (const e of fallenEnemies(enemies, hp)) {
    const tile = tileCenter(e);
    const key = e.x + "," + e.y;
    const x = tile.x + (occupied.has(key) ? 7 : -2),
      y = tile.y + (occupied.has(key) ? 10 : 0);
    occupied.add(key);
    const shape = relics[shapes[e.archetypeId] ?? "bones"];
    function pixel(a: number, b: number, w: number, h: number, color: string) {
      g.fillStyle(colors[color]).fillRect(x + a * 3, y + b * 3, w * 3, h * 3);
    }
    g.fillStyle(0x100b17, 0.43).fillEllipse(x, y + 9, 48, 12);
    for (let j = 0; j < shape.length; j++)
      for (let i = 0; i < shape[j].length; i++)
        if (shape[j][i] !== ".") pixel(i - 7, j - 5, 1, 1, shape[j][i]);
    if (e.archetypeId === "goblin-archer") {
      pixel(-6, 3, 12, 1, "b");
      for (let i = -5; i <= 5; i++)
        pixel(i, 5 - Math.floor((i * i) / 10), 1, 1, "o");
      pixel(-6, 3, 1, 1, "y");
      pixel(6, 3, 1, 1, "y");
    } else if (e.archetypeId === "goblin") {
      pixel(-6, 3, 3, 1, "o");
      pixel(-3, 2, 1, 3, "y");
      pixel(-2, 3, 5, 1, "m");
      pixel(2, 3, 1, 1, "w");
    }
    if (e.bound?.rounds) {
      soul(g, x + 10, y - 17);
      for (let i = 0; i < e.bound.rounds; i++) {
        g.fillStyle(0x281738).fillRect(x - 19 + 6 * i, y - 21, 6, 9);
        g.fillStyle(0xa7ffdc).fillRect(x - 18 + 6 * i, y - 20, 4, 6);
      }
    } else if (e.bound) {
      // Los restos agotados conservan la silueta de su especie.
      g.fillStyle(0x0e0e19, 0.56).fillEllipse(x, y, 50, 34);
    }
  }
}
