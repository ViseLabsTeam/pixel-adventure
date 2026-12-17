import type Phaser from "phaser";
import type { MoonSiteKind } from "@umbral/content";
import { drawMoonSite, type MoonSiteState } from "../animation/moon-sites";
import { tileCenter, TILE_SIZE } from "./camera-geometry";

export function addMoonSite(
  decor: Phaser.GameObjects.Container,
  site: { id: string; x: number; y: number },
  kind: MoonSiteKind,
  state: MoonSiteState = "ready",
) {
  const { textures, add } = decor.scene;
  const key = `moon-site-${kind}-${state}`;
  if (!textures.exists(key)) {
    const texture = textures.createCanvas(key, TILE_SIZE, TILE_SIZE);
    if (!texture) return;
    const ctx = texture.getContext();
    ctx.save();
    ctx.translate(TILE_SIZE / 2, TILE_SIZE / 2);
    drawMoonSite(ctx, kind, state);
    ctx.restore();
    texture.refresh();
  }
  const { x, y } = tileCenter(site);
  decor.add(add.image(x, y, key).setName("moon-site-" + site.id));
}
