import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { BOARD_OFFSET, TILE_SIZE, tileCenter } from "./camera-geometry";
import { drawDungeon } from "./dungeon-art";
import { brokenWalls, drawField, wallBurst } from "./dungeon-field";

type Graphics = Phaser.GameObjects.Graphics;
type Sprite = Phaser.GameObjects.Sprite;
type Actor = Phaser.GameObjects.Container;

const tones = [0xffc95d, 0x95dfff, 0xff7128];
const clamp = (t: number) => Math.max(0, Math.min(1, t));

// Señales estables de planificación separadas de los efectos animados.
export class DungeonLayer {
  private floor: Graphics;
  private light: Graphics;
  private field: Graphics;
  private bursts: { x: number; y: number; start: number }[] = [];
  private sprite?: Sprite;
  private until = 0;
  private last = -1;
  private previous: GameView;
  private reduced = false;
  constructor(scene: Phaser.Scene, game: GameView, received: number) {
    this.floor = scene.add.graphics().setDepth(1);
    this.light = scene.add.graphics().setDepth(45);
    this.field = scene.add.graphics().setDepth(44);
    this.previous = game;
    drawField(this.field, game);
    if (game.dungeon?.room === 3 && game.bossIntroUntil) {
      this.until = received + Math.max(0, game.bossIntroUntil - game.serverNow);
    }
  }
  introRemaining() {
    return Math.max(0, this.until - performance.now());
  }
  draw(
    game: GameView,
    time: number,
    reduced: boolean,
    actors: Map<string, Actor>,
  ) {
    const ms = reduced ? 0 : Math.floor(time / 67) * 67;
    if (ms === this.last && game === this.previous && this.reduced === reduced)
      return;
    this.reduced = reduced;
    this.last = ms;
    const before = this.previous;
    if (game !== before) {
      if (
        (!before.field && game.field) ||
        JSON.stringify(before.map.walls) !== JSON.stringify(game.map.walls)
      ) {
        drawDungeon(this.floor.scene, game);
        if (!reduced)
          for (const wall of brokenWalls(before, game))
            this.bursts.push({ ...wall, start: ms });
      }
      drawField(this.field, game);
      this.previous = game;
    }
    const g = this.floor.clear(),
      l = this.light.clear();
    const color = tones[(game.stage ?? 1) - 1];
    if (reduced) this.bursts.length = 0;
    while (this.bursts.length && ms - this.bursts[0].start >= 600)
      this.bursts.shift();
    for (const burst of this.bursts)
      wallBurst(l, burst, (ms - burst.start) / 600, color);
    const w = game.map.width * TILE_SIZE,
      h = game.map.height * TILE_SIZE;
    for (let i = 0; i < 64; i++) {
      const k = (ms * (0.00012 + (i % 4) * 0.00004) + i * 0.382) % 1;
      const x =
        BOARD_OFFSET -
        60 +
        ((i * 103.5) % (w + 120)) +
        10 * Math.sin(i + k * 4);
      const y = BOARD_OFFSET + h + 50 - k * (h + 100);
      const border =
        x < BOARD_OFFSET || x > BOARD_OFFSET + w || y > BOARD_OFFSET + h;
      l.fillStyle(
        i % 3 ? color : 0xffefbe,
        Math.sin(Math.PI * k) * (border ? 0.92 : 0.46),
      ).fillRect(x, y, i % 3 ? 2 : 3, game.stage === 3 ? 5 : 2);
    }
    for (const x of [BOARD_OFFSET - 18, BOARD_OFFSET + w + 18]) {
      for (const y of [BOARD_OFFSET + 59, BOARD_OFFSET + h - 85]) {
        const strength = 0.8 + Math.sin(ms * 0.006 + x + y) * 0.18;
        for (let i = 1; i < 6; i++)
          l.fillStyle(color, 0.037 * strength).fillCircle(
            x,
            y,
            i * 13 * strength,
          );
      }
    }
    const remain = reduced ? 0 : this.introRemaining();
    if (remain < 550)
      for (const p of game.dangerTiles ?? []) {
        const { x, y } = tileCenter(p);
        // Marco interrumpido y rombo con exclamación, distinguibles sin color.
        g.fillStyle(0xc01e24, 0.24 + 0.05 * Math.sin(ms * 0.005)).fillRect(
          x - 31,
          y - 31,
          62,
          62,
        );
        for (const s of [-1, 1])
          for (const t of [-1, 1]) {
            g.fillStyle(0xff7356)
              .fillRect(x + 28 * s - 1, y + 22 * t - 7, 3, 15)
              .fillRect(x + 22 * s - 7, y + 28 * t - 1, 15, 3);
          }
        // El marco queda en el piso. Si hay un enemigo encima, la alerta
        // flotante ocultaría su silueta y el héroe no puede entrar ahí.
        if (
          game.dungeon?.formation &&
          game.enemies.some((e) => e.hp > 0 && e.x === p.x && e.y === p.y)
        )
          continue;
        const cx = x + 19,
          cy = y - 18;
        l.fillStyle(0x5f101e)
          .fillTriangle(cx - 10, cy, cx, cy - 10, cx + 10, cy)
          .fillTriangle(cx - 10, cy, cx, cy + 10, cx + 10, cy);
        l.fillStyle(0xffdf9c)
          .fillRect(cx - 1, cy - 6, 3, 7)
          .fillRect(cx - 1, cy + 3, 3, 2);
      }
    const boss = game.dungeon?.room === 3 ? game.enemies[0] : undefined;
    if (!boss) return;
    const pos = tileCenter(boss);
    if (boss.hp > 0 && boss.hp * 2 <= boss.maxHp) {
      for (let i = 0; i < 12; i++) {
        const a = ms * 0.002 + (i * Math.PI) / 6;
        g.fillStyle(0xff4532, 0.77).fillRect(
          pos.x + 35 * Math.cos(a),
          pos.y + 15 * Math.sin(a) + 15,
          5,
          5,
        );
      }
    }
    if (remain <= 0 || reduced) {
      if (this.sprite?.active) this.sprite.setAlpha(1).setY(25);
      this.sprite = undefined;
      return;
    }
    const sprite = actors.get(boss.id)?.getByName("sprite") as Sprite | null;
    if (!sprite) return;
    this.sprite = sprite;
    const elapsed = 5500 - remain;
    const rise = clamp((elapsed - 300) / 1050);
    sprite
      .setAlpha(clamp(rise * 1.4))
      .setY(
        25 +
          (1 - rise) ** 2 *
            (game.stage === 2 ? -76 : game.stage === 3 ? -100 : 39),
      );
    const fade = clamp((remain - 500) / 1300);
    const x = pos.x,
      y = pos.y + 19;
    for (let radius = 22; radius < 95; radius += 12)
      g.fillStyle(color, 0.055 * fade).fillCircle(x, y - 30, radius);
    for (const r of [55, 70])
      g.lineStyle(2, color, 0.85 * fade).strokeEllipse(x, y, r * 2, r * 0.63);
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12 + ms * 0.001;
      const k = (i * 0.862 + elapsed * 0.00046) % 1;
      const dx = Math.cos(a) * 65,
        dy = Math.sin(a) * 21;
      g.fillStyle(color, 0.9 * fade).fillRect(x + dx, y + dy, 6, 3);
      l.fillStyle(i % 3 ? color : 0xfff6bf, Math.sin(k * Math.PI) * fade);
      if (game.stage === 2) l.fillRect(x + dx, y + dy - 135 * k, 2, 8);
      else if (game.stage === 3)
        l.fillRect(x + dx, y + dy - 88 * k, 4, 4 + Math.sin(k * Math.PI) * 4);
      else l.fillRect(x + dx, y + dy - 42 * Math.sin(k * Math.PI), 5, 5);
    }
  }
}

export function tacticalImpact(
  scene: Phaser.Scene,
  target: Actor,
  kind: string,
  amount = 0,
) {
  const x = target.x,
    y = target.y - 8;
  const blocked = kind === "BLOCK";
  const color = blocked ? 0x92ecff : kind === "HAZARD" ? 0xfb6339 : 0xffcd70;
  const g = scene.add.graphics().setPosition(x, y).setDepth(116);
  if (blocked) {
    g.fillStyle(0x174c77, 0.86)
      .fillRect(-18, -18, 36, 26)
      .fillTriangle(-18, 8, 18, 8, 0, 22);
    g.lineStyle(3, color)
      .lineBetween(-18, 8, 0, 22)
      .lineBetween(18, 8, 0, 22)
      .lineBetween(-18, 8, -18, -18)
      .lineBetween(18, 8, 18, -18)
      .lineBetween(-18, -18, 18, -18);
    g.fillStyle(0xfff3b4).fillRect(-2, -12, 4, 24).fillRect(-10, -6, 20, 4);
  } else if (kind === "OPPORTUNITY") {
    g.fillStyle(color).fillTriangle(-33, 30, 26, -31, 12, 0);
    g.fillStyle(0xfff8c2).fillTriangle(-33, -30, 26, 31, 12, 0);
  } else {
    for (let i = -2; i <= 2; i++) {
      const h = 36 - Math.abs(i) * 9;
      g.fillStyle(color, 0.84).fillTriangle(
        i * 11 - 7,
        23,
        i * 11 + 7,
        23,
        i * 11,
        -h,
      );
      g.fillStyle(0xffefb4).fillTriangle(
        i * 11 - 3,
        23,
        i * 11 + 3,
        23,
        i * 11,
        -h * 0.5,
      );
    }
  }
  const txt = blocked
    ? "Bloqueo"
    : (kind === "OPPORTUNITY"
        ? "Intercepción"
        : kind === "TRAP"
          ? "Trampa"
          : "Peligro") +
      " −" +
      amount;
  const label = scene.add
    .text(x, y - 36, txt, {
      fontFamily: "Pixel Operator",
      fontSize: "19px",
      color: "#fff9c3",
      stroke: "#131321",
      strokeThickness: 4,
    })
    .setDepth(117)
    .setOrigin(0.5);
  scene.tweens.add({
    targets: label,
    y: y - 82,
    alpha: 0,
    duration: 1100,
    ease: "Quad.easeIn",
    onComplete: () => label.destroy(),
  });
  scene.tweens.add({
    targets: g,
    scale: 1.42,
    alpha: 0,
    duration: 670,
    onComplete: () => g.destroy(),
  });
}
