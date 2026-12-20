import type Phaser from "phaser";
import type { Battlefield, GameView } from "@umbral/protocol";
import { tileCenter } from "./camera-geometry";

type Graphics = Phaser.GameObjects.Graphics;
type Threat = Battlefield["threats"][number];
type Point = Battlefield["cover"][number];
const ink = 0x100e1b;
const colors = {
  strike: 0xff7652,
  strong: 0xff4053,
  move: 0xffcf6a,
  stun: 0xd4afff,
  idle: 0xb8bab6,
  raise: 0x76ffb1,
};
const directions = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
// Glifos de tres por cinco para J1–J6, a dos píxeles por punto.
const glyphs = [
  [7, 1, 1, 5, 7],
  [2, 6, 2, 2, 7],
  [7, 1, 7, 4, 7],
  [7, 1, 7, 1, 7],
  [5, 5, 7, 1, 1],
  [7, 4, 7, 1, 7],
  [7, 4, 7, 5, 7],
];

function intent(g: Graphics, p: Point, threat: Threat, slot?: number) {
  const { x, y } = tileCenter(p);
  // El frente se mantiene aunque cambie el blanco previsto. Usar siempre
  // la misma esquina deja libres la silueta central, los PV y el nombre.
  const u = x - 25,
    v = y - 21;
  const [dx, dy] = directions[threat.facing];
  const color = colors[threat.kind];
  g.fillStyle(ink, 0.93).fillRect(u - 8, v - 8, 16, 16);
  g.fillStyle(color);
  for (let i = -3; i <= 3; i++) {
    const step = 4 - Math.abs(i) * 2;
    g.fillRect(
      u + dx * step - dy * i * 2 - (dx ? 2 : 1),
      v + dy * step + dx * i * 2 - (dy ? 2 : 1),
      dx ? 4 : 2,
      dy ? 4 : 2,
    );
  }
  g.fillRect(
    u - 2 * dx - (dx ? 4 : 2),
    v - 2 * dy - (dy ? 4 : 2),
    dx ? 8 : 4,
    dy ? 8 : 4,
  );
  if (threat.kind === "stun") {
    g.fillStyle(ink).fillRect(u - 8, v + 8, 16, 6);
    g.fillStyle(color)
      .fillRect(u - 5, v + 8, 4, 4)
      .fillRect(u + 1, v + 8, 4, 4);
  }
  if (
    slot === undefined ||
    (threat.kind !== "strike" && threat.kind !== "strong")
  )
    return;
  const strong = threat.kind === "strong";
  const left = x + 11;
  g.fillStyle(ink).fillRect(left, v - 9, 22, strong ? 22 : 18);
  g.fillStyle(strong ? 0xb61430 : 0x812433).fillRect(left + 2, v - 7, 18, 14);
  if (strong)
    g.fillStyle(0xffdc63)
      .fillRect(left + 2, v + 8, 18, 3)
      .fillRect(left + 2, v - 9, 18, 2);
  g.fillStyle(0xfff8d1);
  for (const [i, index] of [0, slot + 1].entries()) {
    glyphs[index].forEach((row, r) => {
      for (let j = 0; j < 3; j++) {
        if (row & (4 >> j))
          g.fillRect(left + 4 + i * 8 + j * 2, v - 5 + r * 2, 2, 2);
      }
    });
  }
}

function shield(g: Graphics, p: Point) {
  const c = tileCenter(p);
  const x = c.x + 25,
    y = c.y + 1;
  g.fillStyle(ink)
    .fillRect(x - 8, y - 8, 16, 12)
    .fillRect(x - 6, y + 4, 12, 2)
    .fillRect(x - 4, y + 6, 8, 2)
    .fillRect(x - 2, y + 8, 4, 2);
  g.fillStyle(0x91f1ff)
    .fillRect(x - 6, y - 6, 12, 8)
    .fillRect(x - 4, y + 2, 8, 2)
    .fillRect(x - 2, y + 4, 4, 2);
  g.fillStyle(0x18527b)
    .fillRect(x - 4, y - 4, 8, 4)
    .fillRect(x - 2, y, 4, 2);
  g.fillStyle(0xffffff).fillRect(x - 4, y - 6, 4, 2);
}

// Se recalcula solo al recibir una vista, no por fotograma. Frente e intención
// se retiran durante la resolución para no pegar señales a celdas ya vacías.
export function drawField(g: Graphics, game: GameView) {
  g.clear();
  if (!game.field || game.status !== "ACTIVE" || game.plan?.step === "resolve")
    return;
  for (const tile of game.field.cover) shield(g, tile);
  for (const threat of game.field.threats) {
    const enemy = game.enemies.find((e) => e.id === threat.enemyId && e.hp > 0);
    if (!enemy) continue;
    const target = game.players.find(
      (p) => p.id === threat.targetId && p.hp > 0,
    );
    intent(g, enemy, threat, target?.slot);
  }
}

export function brokenWalls(before: GameView, after: GameView) {
  // Un historial recibido al ingresar o reconectar no debe volver a animar
  // una rotura anterior. Tiene que haber desaparecido ese obstáculo ahora.
  return after.events.flatMap((e) => {
    const p = e.path?.[0];
    if (
      e.kind !== "WALL_BREAK" ||
      !p ||
      before.events.some((old) => old.id === e.id)
    )
      return [];
    const at = (w: Point) => w.x === p.x && w.y === p.y;
    return before.map.walls.some(at) && !after.map.walls.some(at) ? [p] : [];
  });
}

export function wallBurst(g: Graphics, p: Point, t: number, color: number) {
  const { x, y } = tileCenter(p);
  const alpha = 1 - t * t;
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    const distance = (28 + (i % 5) * 6) * Math.sqrt(t);
    const dx = Math.round(x + distance * Math.cos(a)),
      dy = Math.round(
        y +
          distance * Math.sin(a) * 0.55 -
          (18 + (i % 3) * 7) * 4 * t * (1 - t),
      );
    if (i % 2) {
      g.fillStyle(ink, alpha).fillRect(dx - 4, dy - 3, 8, 7);
      g.fillStyle(0x99918a, alpha).fillRect(dx - 3, dy - 2, 5, 4);
      g.fillStyle(0xffefc8, alpha).fillRect(dx - 3, dy - 2, 4, 1);
    } else {
      g.fillStyle(color, alpha)
        .fillRect(dx - 1, dy - 4, 2, 8)
        .fillRect(dx - 4, dy - 1, 8, 2);
      g.fillStyle(0xfff6c3, alpha).fillRect(dx - 1, dy - 1, 2, 2);
    }
  }
}
