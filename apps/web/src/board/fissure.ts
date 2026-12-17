import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import { tileCenter, TILE_SIZE } from "./camera-geometry";
import { fissureBands, fissureFrame, fissureTile } from "../animation/fissure";

// Ground layer, below combatants and selection outlines. Reuse one graphics
// object, including on reconnect or when the burning cells expire.
export class FissureLayer {
  private frame = -1;
  private signature = "";
  private centers: { x: number; y: number }[] = [];
  private vertical = false;

  constructor(private ground: Phaser.GameObjects.Graphics) {}

  set(fissure: GameView["fissure"]) {
    const signature = JSON.stringify(fissure?.cells ?? []);
    if (this.signature === signature) return;
    this.signature = signature;
    this.centers = fissure?.cells.map(tileCenter) ?? [];
    this.vertical =
      this.centers.length > 1 && this.centers[0].x === this.centers[1].x;
    this.frame = -1;
    this.ground.clear();
  }

  draw(time: number, reduced: boolean) {
    const frame = reduced ? 0 : fissureFrame(time);
    if (this.frame === frame || !this.centers.length) return;
    this.frame = frame;
    const g = this.ground.clear();
    const half = TILE_SIZE / 2;
    this.centers.forEach(({ x, y }, index) => {
      const { seam, branches, embers, glow } = fissureTile(
        { x, y },
        index,
        frame,
        this.vertical,
      );
      g.fillStyle(0x431b18, 0.65).fillRoundedRect(
        x - half + 2,
        y - half + 2,
        TILE_SIZE - 4,
        TILE_SIZE - 4,
        8,
      );
      g.fillStyle(0xff5009, glow).fillCircle(x, y, half - 3);
      for (const [width, color] of fissureBands) {
        g.lineStyle(width, color).beginPath().moveTo(seam[0].x, seam[0].y);
        for (let i = 1; i < seam.length; i++) g.lineTo(seam[i].x, seam[i].y);
        g.strokePath();
        for (const [start, branch] of branches) {
          g.lineStyle(Math.max(1, width / 2), color).lineBetween(
            start.x,
            start.y,
            branch.x,
            branch.y,
          );
        }
      }
      for (const { px, py, alpha } of embers) {
        g.fillStyle(0xff4a0a, alpha).fillTriangle(
          px - 5,
          py + 6,
          px + 4,
          py + 6,
          px + 3,
          py - 9,
        );
        g.fillStyle(0xffe37e, alpha).fillRect(px - 1, py - 3, 3, 6);
      }
    });
  }
}
