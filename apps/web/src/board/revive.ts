import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { tileCenter } from "./camera-geometry";

type Graphics = Phaser.GameObjects.Graphics;
const mint = 0x79ffbc;
const gold = 0xffd368;

function cross(g: Graphics, x: number, y: number, r: number, color: number) {
  const w = Math.ceil(r / 3);
  g.fillStyle(color)
    .fillRect(x - w, y - r, w * 2, r * 2)
    .fillRect(x - r, y - w, r * 2, w * 2);
}

// Anclado a la casilla. La exclamación de peligro ocupa la esquina opuesta.
export function drawFallen(
  g: Graphics,
  state: GameView,
  displayedHp: ReadonlyMap<string, number>,
) {
  g.clear();
  if (state.status !== "ACTIVE" || state.dungeon?.treasure) return;
  for (const p of state.players) {
    if (p.crossed || displayedHp.get(p.id) !== 0) continue;
    const center = tileCenter(p);
    const x = center.x - 23;
    const y = center.y + 16;
    g.fillStyle(0x0a1d20)
      .fillRect(x - 11, y - 8, 22, 16)
      .fillRect(x - 8, y - 11, 16, 22);
    g.fillStyle(gold)
      .fillRect(x - 7, y - 10, 14, 2)
      .fillRect(x - 7, y + 8, 14, 2);
    cross(g, x, y, 6, mint);
  }
}

export function playRevive(
  scene: Phaser.Scene,
  hero: Phaser.GameObjects.Container,
  amount: number,
  reduced: boolean,
  current: () => boolean,
  done?: () => void,
) {
  const { x, y } = hero;
  const label = scene.add
    .text(x, y - 61, "+" + amount + " PV", {
      fontFamily: "Pixel Operator",
      fontSize: "21px",
      color: "#bbffcb",
      stroke: "#07281c",
      strokeThickness: 4,
    })
    .setOrigin(0.5)
    .setDepth(102);
  if (reduced) {
    scene.time.delayedCall(1100, () => label.destroy());
    return;
  }
  const glow = scene.add.graphics().setDepth(6);
  const sparks = scene.add.graphics().setDepth(101);
  const clock = { t: 0 };
  scene.tweens.add({
    targets: clock,
    t: 1,
    duration: 1200,
    onUpdate: () => {
      glow.clear();
      sparks.clear();
      if (!current() || !hero.active) {
        label.setVisible(false);
        return;
      }
      const t = clock.t;
      const rise = 1 - (1 - t) ** 3;
      const spread = Math.min(1, t * 4);
      const fade = Math.min(1, 4 * (1 - t));
      label.setY(y - 34 - rise * 38).setAlpha(spread * fade);
      glow.setAlpha(fade);
      sparks.setAlpha(fade);
      // Columnas de luz detrás de la figura y un sello a sus pies.
      for (let i = -3; i <= 3; i++) {
        const h = Math.round((116 - 19 * Math.abs(i)) * spread);
        glow
          .fillStyle(i % 2 ? mint : gold, 0.38 - 0.27 * t)
          .fillRect(x + i * 9 - 4, y + 24 - h, 7, h);
      }
      for (let i = 0; i < 32; i++) {
        const a = (Math.PI * i) / 16 + t;
        const px = x + Math.round(Math.cos(a) * (10 + 24 * rise));
        const py = y + 19 + Math.round(Math.sin(a) * (4 + 10 * rise));
        sparks.fillStyle(i % 4 ? mint : gold).fillRect(px - 2, py - 1, 4, 3);
      }
      for (const side of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const p = Math.max(0, (t - i * 0.04) / 0.64);
          if (!p || p >= 1) continue;
          const px = x + side * Math.round(21 + 15 * Math.sin(Math.PI * p));
          const py = Math.round(y + 14 - p * (94 + 8 * (i % 3)));
          if (i % 3 === 0) cross(sparks, px, py, 5, i % 2 ? mint : gold);
          else sparks.fillStyle(0xfff7bc).fillRect(px, py, 3, 3);
        }
      }
    },
    onComplete: () => {
      label.destroy();
      glow.destroy();
      sparks.destroy();
      done?.();
    },
  });
}
