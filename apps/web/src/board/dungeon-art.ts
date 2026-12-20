import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { BOARD_OFFSET, TILE_SIZE } from "./camera-geometry";
import { foundry } from "./foundry";
import { cardTable } from "./host-art";

// A tile contains 32 painted pixels. All floor edges and columns are placed
// from the authoritative collision grid, including on small portrait screens.
export function drawDungeon(scene: Phaser.Scene, game: GameView) {
  const { width, height, walls } = game.map;
  const room = game.dungeon!.room;
  const moon = game.stage === 2;
  const forge = game.stage === 3;
  const T = 32,
    pad = 12 * T,
    W = width * T,
    H = height * T;
  // Reutilizar el mismo lienzo cuando se rompe un pilar. El paño del
  // Anfitrión también pinta sus obstáculos directamente sobre el fondo.
  const existing = scene.textures.exists("chamber");
  const texture = existing
    ? (scene.textures.get("chamber") as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas("chamber", W + pad * 2, H + pad * 2)!;
  const ctx = texture.context;
  ctx.setTransform(1, 0, 0, 1, pad, pad);
  let seed = 1211 + room * 7 + (moon ? 911 : 0);
  function rand(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  }
  function box(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.floor(x), Math.floor(y), w, h);
  }
  function glow(x: number, y: number, r: number, col: string) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, "transparent");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.globalCompositeOperation = "source-over";
  }
  const base = forge ? "#260e18" : moon ? "#0a1228" : "#0a1718",
    dark = forge ? "#1d1420" : moon ? "#101832" : "#172322";
  const stone = forge
    ? ["#291627", "#483044", "#69434a", "#966050", "#ffbc67"]
    : moon
      ? ["#1b2843", "#324566", "#475d7d", "#647da0", "#9ab4cb"]
      : ["#24332e", "#414c41", "#606752", "#85856a", "#b4a483"];
  const light = forge ? "#ffbf43" : moon ? "#82e4fa" : "#f0bd63";
  const floor = forge
    ? ["#675364", "#6c5263", "#624958", "#745865"]
    : moon
      ? ["#425776", "#485d7b", "#3d5472", "#4b6282"]
      : ["#596451", "#606954", "#646d58", "#56614e"];
  const cloth = forge
    ? "#7e1c2e"
    : moon
      ? "#593c73"
      : room === 3
        ? "#77362d"
        : "#315449";
  box(-pad, -pad, W + 2 * pad, H + 2 * pad, base);
  // Dark water and scattered moss beyond the raised walkways.
  if (forge) foundry(ctx, W, H, room, rand);
  else
    for (let i = 0; i < 20000; i++) {
      const x = rand(W + pad * 2) - pad,
        y = rand(H + pad * 2) - pad;
      box(
        x,
        y,
        3 + rand(15),
        1 + rand(3),
        moon
          ? ["#142243", "#1a2a49", "#0b1832"][rand(3)]
          : ["#102421", "#152524", "#182f24"][rand(3)],
      );
      if (rand(16) === 0) box(x, y, 3, 1, moon ? "#365572" : "#33472a");
    }
  function brick(x: number, y: number, w: number, h: number, k = 1) {
    box(x, y, w, h, dark);
    box(x + 1, y + 1, w - 2, h - 2, stone[k]);
    box(x + 2, y + 1, w - 4, 1, stone[k + 1]);
    box(x + w - 2, y + 2, 1, h - 3, stone[0]);
    for (let n = 0; n < w / 6; n++)
      box(x + 2 + rand(w - 5), y + 2 + rand(h - 4), 2, 1, "#0002");
  }
  function pillar(x: number, y: number, tall: boolean) {
    const h = tall ? 42 : 21;
    box(x - 12, y - 2, 25, 6, "#080e1677");
    brick(x - 12, y - 7, 24, 8, 2);
    brick(x - 10, y - 11, 20, 6);
    box(x - 8, y - h, 16, h - 10, stone[0]);
    box(x - 6, y - h, 11, h - 10, stone[2]);
    for (const n of [-5, -1, 3]) box(x + n, y - h, 1, h - 11, stone[1]);
    brick(x - 10, y - h, 20, 6, 2);
    brick(x - 12, y - h - 6, 24, 9, 2);
    box(x - 8, y - h - 4, 16, 3, stone[1]);
    box(x - 4, y - h - 4, 8, 1, stone[3]);
    if (tall) {
      box(x - 7, y - h + 6, 14, 23, cloth);
      box(x - 6, y - h + 29, 12, 2, cloth);
      for (const a of [-1, 1])
        for (let s = 0; s <= 4; s++) {
          box(x + a * s, y - h + 10 + s, 1, 2, light);
          box(x + a * s, y - h + 18 - s, 1, 2, light);
        }
      box(x, y - h + 18, 1, 6, light);
    }
  }
  function flame(x: number, y: number) {
    brick(x - 7, y, 14, 6, 2);
    box(x - 4, y + 5, 8, 3, stone[0]);
    for (let i = 0; i < 6; i++) {
      const h = 4 + rand(7);
      box(x - 5 + i * 2, y - h, 2, h, moon ? "#2682e2" : "#cd4528");
      box(x - 5 + i * 2, y - h + 3, 2, h - 3, light);
    }
    box(x - 2, y - 5, 4, 5, "#fff8cf");
    glow(x, y - 4, 35, moon ? "#51cbf366" : "#ff851875");
    for (let i = 0; i < 6; i++)
      box(x + rand(13) - 6, y - 12 - rand(11), 1, 1, light);
  }
  for (let x = -16; x < W + 16; x += 16) {
    brick(x, H + 13, 16, 12);
    brick(x, H + 6, 16, 9, 2);
    brick(x, -17, 16, 10, 2);
    brick(x, H, 16, 8, 2);
    for (let y = -60; y < -20; y += 10) brick(x + (y % 20 ? 8 : 0), y, 16, 10);
    brick(x, -22, 16, 6);
    brick(x, -9, 16, 9);
    if (rand(3) === 0)
      for (let i = 0; i < 7; i++)
        box(
          x + rand(13),
          H + 8,
          2,
          rand(22),
          forge ? "#fc7b2b" : moon ? "#437080" : "#466034",
        );
  }
  for (let y = -16; y <= H; y += 16) {
    brick(-16, y, 16, 16, 2);
    brick(W, y, 16, 16, 2);
    box(-4, y, 4, 16, stone[0]);
    box(W, y, 2, 16, stone[3]);
  }
  for (let row = 0; row < height; row++)
    for (let col = 0; col < width; col++) {
      const x = col * T,
        y = row * T;
      box(x, y, T, T, stone[0]);
      box(x + 1, y + 1, 31, 30, floor[rand(4)]);
      box(x + 2, y + 1, 28, 1, "#ffeec52b");
      box(x + 1, y + 2, 1, 27, "#fff4");
      box(x + 30, y + 2, 1, 29, "#13172040");
      box(x + 1, y + 30, 30, 1, "#10192750");
      for (let n = 0; n < 20; n++)
        box(
          x + 2 + rand(25),
          y + 3 + rand(25),
          1 + rand(4),
          1 + rand(2),
          rand(2) ? "#10182218" : "#f5f2c912",
        );
      if (rand(6) === 0) {
        let a = x + rand(22) + 5;
        for (let dy = 1; dy < 10; dy += 2) {
          box(a, y + dy, 1, 2, "#17182155");
          a += rand(3) - 1;
        }
      }
      if (row === 3 && room === 3) {
        box(x, y + 3, 32, 26, cloth);
        for (const i of [4, 6, 26, 28]) box(x, y + i, 32, 1, "#e2b97888");
        for (let s = 0; s < 7; s++)
          for (const dx of [-1, 1])
            for (const dy of [-1, 1])
              box(x + 16 + s * dx, y + 16 + dy * (6 - s), 1, 1, "#ecc16d77");
      }
      if (col === 0 || col === width - 1 || row === 0 || row === height - 1) {
        box(x + 2, y + 2, 28, 28, "#050e191c");
        for (const dx of [3, 27])
          for (const dy of [3, 27]) box(x + dx, y + dy, 2, 2, stone[3]);
      }
    }
  // El derrumbe no cambia las llamas, el musgo ni las piedras vecinas.
  const scenerySeed = seed;
  for (const wall of walls) {
    seed = scenerySeed + wall.y * width + wall.x;
    const x = wall.x * T + 16,
      y = wall.y * T + 29;
    pillar(x, y, false);
    box(x - 5, y - 25, 10, 2, light);
    glow(x, y - 25, 14, moon ? "#3beaff44" : "#e8ac4944");
    if (game.field) {
      for (const [i, dx] of [2, 1, 0, -1, 0, 1, 0, -1, -2, -3].entries()) {
        box(x + dx, y - 26 + i * 2, 2, 3, "#160f1d");
        box(x + dx - 1, y - 26 + i * 2, 1, 2, light);
      }
    }
  }
  seed = scenerySeed;
  for (const x of [-8, W + 8]) {
    for (const y of [5, 75, H - 49, H + 16]) {
      pillar(x, y, true);
      flame(x, y - 48);
    }
    for (let i = 0; i < 4; i++)
      brick(x - 9 - i * 2, H / 2 - 21 + i * 10, 20 + i * 4, 10, 2);
  }
  for (const x of [T * 1.5, W / 2 - 32, W / 2 + 32, W - T * 1.5]) {
    pillar(x, -6, true);
    flame(x, -54);
    flame(x, H + 9);
  }
  // Sealed arch and the current room's row of lit runes.
  const mid = W / 2;
  for (let i = 0; i < 4; i++)
    box(mid - 24 + i * 3, -41 - i * 4, 48 - i * 6, 34 + i * 4, dark);
  for (let i = 0; i < 7; i++) box(mid - 20 + i * 6, -37, 3, 29, stone[1]);
  for (const y of [-14, -31]) box(mid - 21, y, 42, 3, stone[2]);
  for (let i = 0; i < 3; i++) {
    const x = mid + (i - 1) * 11;
    box(x - 3, -25, 7, 7, base);
    if (i < room) {
      box(x - 2, -23, 5, 3, light);
      box(x - 1, -24, 3, 5, light);
      glow(x, -22, 11, moon ? "#3ad5ff75" : "#fba63180");
    }
  }
  for (let i = 0; i < 170; i++) {
    const x = rand(W + 144) - 72,
      y = rand(2) ? H + 32 + rand(64) : -65 - rand(50);
    if (forge) {
      box(x, y, 2, 3, light);
      if (!rand(4)) glow(x, y, 18, "#eb451845");
    } else if (moon) {
      for (let j = 0; j < 6; j++)
        box(
          x + j,
          y - Math.min(j, 5 - j),
          1,
          3 + Math.min(j, 5 - j),
          j < 3 ? "#455b98" : "#27456d",
        );
      if (!rand(6)) glow(x, y, 17, "#468ae542");
    } else {
      for (let j = 0; j < 8; j++)
        box(
          x + rand(12),
          y + rand(10),
          4,
          3,
          ["#1e3827", "#2e4828", "#3e5731"][rand(3)],
        );
    }
  }
  if (game.dungeon?.finale) cardTable(ctx, W, H, walls, rand);
  for (const point of game.field?.rubble ?? game.dungeon?.broken ?? []) {
    const x = point.x * T,
      y = point.y * T;
    seed = 982 + point.y * width + point.x;
    // Bordes bajos y centro despejado para que se vea el paso abierto.
    for (let n = 0; n < 15; n++) {
      const dx = x + (n % 2 ? 2 : 20) + rand(8),
        dy = y + 4 + rand(23);
      const size = rand(4) + 2;
      box(dx - 1, dy, size + 1, 3, "#0c0b2077");
      if (game.dungeon?.finale) {
        box(dx, dy - 2, 3, 4, n % 3 ? "#e4c687" : "#822342");
        box(dx + 1, dy - 1, 1, 2, "#ad2244");
      } else {
        box(dx, dy - 1, size, 3, stone[0]);
        box(dx, dy - 1, size - 1, 2, stone[2]);
        box(dx + 1, dy - 1, size - 1, 1, n % 3 ? stone[4] : light);
      }
    }
  }
  const shade = ctx.createRadialGradient(
    mid,
    H / 2,
    H * 0.45,
    mid,
    H / 2,
    W * 0.95,
  );
  shade.addColorStop(0, "#060e1600");
  shade.addColorStop(1, "#060e16ed");
  ctx.fillStyle = shade;
  ctx.fillRect(-pad, -pad, W + pad * 2, H + pad * 2);
  texture.refresh();
  if (existing) return;
  const scale = TILE_SIZE / T;
  scene.add
    .image(BOARD_OFFSET - pad * scale, BOARD_OFFSET - pad * scale, "chamber")
    .setOrigin(0)
    .setScale(scale);
}
