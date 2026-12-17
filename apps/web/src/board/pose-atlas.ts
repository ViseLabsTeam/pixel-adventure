import type Phaser from "phaser";

export type Clip = {
  duration: number;
  delays: number[];
  count: number;
  originX: number;
  originY: number;
  scale: number;
};

// Una textura por acción, compartida por todos los actores del mismo tipo.
export function addPoseAtlas(
  scene: Phaser.Scene,
  clips: Record<string, Clip>,
  id: string,
  action: string,
  delays: number[],
  draw: (ctx: CanvasRenderingContext2D, ms: number) => void,
  size = 160,
) {
  const count = delays.length;
  const texture = scene.textures.createCanvas(
    id + "-" + action,
    size * count,
    size,
  );
  if (!texture) return;
  const ctx = texture.getContext();
  let duration = 0;
  for (let frame = 0; frame < count; frame++) {
    ctx.save();
    ctx.translate(size * frame + size / 2, size / 2);
    ctx.beginPath();
    ctx.rect(-size / 2, -size / 2, size, size);
    ctx.clip();
    draw(ctx, duration);
    ctx.restore();
    texture.add(frame, 0, frame * size, 0, size, size);
    duration += delays[frame];
  }
  texture.refresh();
  // El sprite se monta 25 px bajo el centro del actor.
  clips[action] = {
    count,
    delays,
    duration,
    originX: 0.5,
    originY: (size / 2 + 25) / size,
    scale: 1,
  };
}
