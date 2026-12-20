import type Phaser from "phaser";
import { validTiming, type SheetClip } from "../animation/clip";
import { drawMagePose, spells } from "../animation/mage";
import { drawLightningChain, drawMageEffects } from "../animation/mage-effects";
import { castGeometry } from "./cast-geometry";
import { contactFrame } from "./camera-shots";
import { criticalTime } from "./finishing-blow";
import type { Clip } from "./pose-atlas";

type Point = { x: number; y: number };
let serial = 0;

export type HeroArt = {
  id: import("@umbral/content").ClassId;
  size: number;
  attacks: Record<string, string>;
  source: (action: string) => { name: string; count: number };
  render: (
    canvas: HTMLCanvasElement,
    source: SheetClip,
    action: string,
    t: number,
    dx: number,
    dy: number,
    fx?: CanvasRenderingContext2D,
    hit?: boolean,
    route?: Point[],
  ) => void;
};

export const mageArt: HeroArt = {
  id: "mage",
  size: 224,
  attacks: spells,
  source: () => ({ name: "basic", count: 96 }),
  render(canvas, source, action, t, dx, dy, fx, hit = true, route) {
    const hand = drawMagePose(
      canvas,
      source,
      action,
      fx ? t * source.duration : Math.round(t * source.duration),
      dx < 0 ? -1 : 1,
      !!fx,
    );
    if (!fx || !hand || t < 0.3) return;
    fx.save();
    fx.translate(fx.canvas.width / 2, fx.canvas.height / 2);
    drawMageEffects(fx, action, t, hand.x, hand.y, dx, dy, hit);
    fx.restore();
    if (action === "ultimate" && hit && route) drawLightningChain(fx, t, route);
  },
};

function sourceClip(
  scene: Phaser.Scene,
  id: string,
  action: string,
  count?: number,
): SheetClip | undefined {
  const key = id + "-source-" + action;
  const timing = scene.cache.json.get(id + "-clips")?.[action];
  if (!scene.textures.exists(key) || !validTiming(timing)) return;
  const sheet = scene.textures.get(key).getSourceImage();
  if (
    !(sheet instanceof HTMLImageElement || sheet instanceof HTMLCanvasElement)
  )
    return;
  const width = "naturalWidth" in sheet ? sheet.naturalWidth : sheet.width;
  const height = "naturalHeight" in sheet ? sheet.naturalHeight : sheet.height;
  if (
    width % 256 ||
    height % 256 ||
    width * height < timing.delays.length * 256 * 256
  )
    return;
  if (count !== undefined && timing.delays.length !== count) return;
  return { ...timing, sheet };
}

export function prepareHero(
  scene: Phaser.Scene,
  art: HeroArt,
): Record<string, Clip> {
  const { id } = art;
  // The extra vertical room for the raised sword is only needed during attacks.
  const size = 224;
  const clips: Record<string, Clip> = {};
  const scratch = document.createElement("canvas");
  scratch.width = scratch.height = size;
  for (const action of ["idle", "walk", "walkUp", "walkDown"]) {
    const source = sourceClip(scene, id, action);
    if (!source) continue;
    const { delays, duration } = source;
    const count = delays.length;
    const columns = Math.ceil(Math.sqrt(count));
    if (columns * size > 4096) continue;
    const texture = scene.textures.createCanvas(
      id + "-" + action,
      columns * size,
      Math.ceil(count / columns) * size,
    );
    if (!texture) continue;
    const ctx = texture.getContext();
    let ms = 0;
    for (let i = 0; i < count; i++) {
      art.render(scratch, source, action, ms / duration, 1, 0);
      const left = (i % columns) * size,
        top = Math.floor(i / columns) * size;
      ctx.drawImage(scratch, left, top);
      texture.add(i, 0, left, top, size, size);
      ms += delays[i];
    }
    texture.refresh();
    clips[action] = {
      count,
      duration,
      delays,
      originX: 0.5,
      originY: (size / 2 + 25) / size,
      scale: 1,
    };
  }
  return clips;
}

export function playHeroAttack(
  scene: Phaser.Scene,
  art: HeroArt,
  sprite: Phaser.GameObjects.Sprite,
  action: string,
  from: Point,
  to: Point,
  depth: number,
  duration: number,
  hit: boolean,
  reducedMotion: () => boolean,
  impact: () => void,
  done: () => void,
  path?: Point[],
  revealFissure?: () => void,
  critical = false,
) {
  const { id, size } = art;
  const { name, count } = art.source(action);
  const source = sourceClip(scene, id, name, count);
  const geometry = castGeometry(
    id,
    size,
    from,
    to,
    action === "ultimate" ? path : undefined,
  );
  if (!geometry) {
    impact();
    done();
    return;
  }
  const {
    end: { x: dx, y: dy },
    width,
    height,
    route,
  } = geometry;
  const key = id + "-cast-" + ++serial;
  const body = scene.textures.createCanvas(key, size, size);
  const fx = scene.textures.createCanvas(key + "-fx", width, height);
  if (!source || !body || !fx || !Object.hasOwn(art.attacks, action)) {
    if (body) scene.textures.remove(key);
    if (fx) scene.textures.remove(key + "-fx");
    scene.time.delayedCall(duration, () => {
      impact();
      done();
    });
    return;
  }
  const pose = scene.add.image(0, 0, key);
  const actor = sprite.parentContainer;
  actor.addAt(pose, actor.getIndex(sprite));
  const effect = scene.add.image(from.x, from.y, key + "-fx").setDepth(depth);
  sprite.setVisible(false);
  const ctx = fx.getContext();
  const clock = { ms: 0 };
  const contact = critical ? contactFrame(id, action) * duration : undefined;
  const update = () => {
    if (reducedMotion() || !pose.active) return effect.destroy();
    const t = criticalTime(clock.ms, duration, contact) / duration;
    ctx.clearRect(0, 0, width, height);
    art.render(body.getCanvas(), source, action, t, dx, dy, ctx, hit, route);
    if (hit && route.length && id === "warrior" && t >= 0.55 && revealFissure) {
      revealFissure();
      revealFissure = undefined;
    }
    body.refresh();
    fx.refresh();
  };
  const tween = scene.tweens.add({
    targets: clock,
    ms: duration,
    duration,
    onUpdate: update,
    onComplete: () => effect.destroy(),
  });
  effect.once("destroy", () => {
    tween.stop();
    if (pose.active) pose.destroy();
    if (sprite.active) sprite.setVisible(true);
    scene.textures.remove(key);
    scene.textures.remove(key + "-fx");
    if (scene.sys.isActive()) {
      impact();
      done();
    }
  });
  update();
}
