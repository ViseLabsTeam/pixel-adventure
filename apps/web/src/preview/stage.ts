import { actorRecipes } from "@umbral/content";
import { drawClip, validTiming, type Timing } from "../animation/clip";
import { flightPlan, type Flight } from "../board/attack-flight";
import { drawArcherPose } from "../animation/archer-pose";
import { amberFlight } from "../animation/amber-flight";
import { arrowPosition } from "../animation/arrow-path";
import { drawGoblinPose } from "../animation/goblin-pose";
import { drawGoblinImpact } from "../animation/goblin-impact";

const actors = { ...actorRecipes.players, ...actorRecipes.enemies };
const origin = { x: 4, y: 2 };
type Point = typeof origin;
type Context = CanvasRenderingContext2D;
export type Clip = Timing & {
  id: string;
  action: string;
  sheet: HTMLImageElement;
  arrow?: HTMLImageElement;
};

async function image(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function loadClip(id: string, action: string): Promise<Clip> {
  const actor = Object.hasOwn(actors, id)
    ? actors[id as keyof typeof actors]
    : undefined;
  const preview =
    id === "goblin-archer" && (action === "idleUp" || action === "idleDown");
  if (!actor || (!preview && !Object.hasOwn(actor.clips, action)))
    throw new Error("Animación desconocida");
  const path =
    `/assets/${actor.folder}/generated` + (preview ? "/preview" : "");
  const [response, sheet, arrow] = await Promise.all([
    fetch(path + "/animations.json"),
    image(path + "/" + action + ".png"),
    "projectile" in actor && action.startsWith("basic")
      ? image(path + "/projectile.png")
      : undefined,
  ]);
  if (!response.ok)
    throw new Error("No se pudo leer el catálogo de animaciones");
  const timing = (await response.json())?.[action];
  if (
    !validTiming(timing) ||
    timing.delays.length >
      (sheet.naturalWidth / 256) * (sheet.naturalHeight / 256)
  ) {
    throw new Error("Fotogramas o tiempos inválidos");
  }
  return { ...timing, id, action, sheet, arrow };
}

function disk(ctx: Context, color: string, radius: number, x = 0, y = 0) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fill();
}

function orb(ctx: Context) {
  disk(ctx, "#9b60ff66", 15);
  ctx.fillStyle = "#6338bc";
  ctx.beginPath();
  ctx.moveTo(-32, 0);
  ctx.lineTo(3, -10);
  ctx.lineTo(3, 10);
  ctx.fill();
  disk(ctx, "#46e6ed", 9);
  ctx.fillRect(-21, -2, 20, 4);
  disk(ctx, "#eeffff", 5, 2, -1);
  ctx.fillRect(-30, 4, 4, 4);
  ctx.fillRect(-24, -8, 3, 3);
}

function projectile(
  ctx: Context,
  clip: Clip,
  plan: Flight,
  ms: number,
  distance: number,
  refined: boolean,
) {
  if (ms < plan.delay) return;
  const progress = Math.min(1, (ms - plan.delay) / plan.duration);
  ctx.rotate(plan.angle);
  const elapsed = ms - clip.duration;
  if (refined && elapsed < 0) {
    const point = arrowPosition(distance, progress, plan.angle);
    ctx.translate(point.x, point.y);
    ctx.rotate(point.angle);
  } else ctx.translate(30 + (distance - 30) * progress, 0);
  if (plan.kind === "arrow" && clip.arrow && elapsed < 190) {
    const frame =
      elapsed < 0
        ? Math.min(3, Math.floor(progress * 4))
        : elapsed < 90
          ? 4
          : 5;
    const size = elapsed < 0 ? 46 : 65;
    ctx.drawImage(
      clip.arrow,
      frame * 100,
      0,
      100,
      100,
      -size / 2,
      -size / 2,
      size,
      size,
    );
  } else if (plan.kind === "orb" && elapsed < 0) orb(ctx);
  if (elapsed >= 0 && elapsed < 300) {
    const t = elapsed / 300;
    ctx.globalAlpha = 1 - t;
    ctx.strokeStyle = plan.kind === "orb" ? "#46e6ed" : "#ffd381";
    ctx.lineWidth = 4 - 3 * t;
    ctx.beginPath();
    ctx.arc(0, 0, 9 + 24 * t, 0, 2 * Math.PI);
    ctx.stroke();
    disk(ctx, "#ffffed", 10 * (1 - t));
  }
}

export function drawGoblinStage(
  canvas: HTMLCanvasElement,
  action: string,
  ms: number,
  target: Point,
  effects: boolean,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  const dx = target.x - origin.x,
    dy = target.y - origin.y;
  drawGoblinPose(ctx, action, ms, dx, dy);
  if (effects && action === "basic")
    drawGoblinImpact(ctx, ms, dx * 70, dy * 70);
  ctx.restore();
}

export function drawStage(
  canvas: HTMLCanvasElement,
  clip: Clip,
  ms: number,
  target: Point,
  effects: boolean,
  refined = false,
  poseFrame?: number,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.save();
  if (target.x < origin.x) ctx.scale(-1, 1);
  if (refined) drawArcherPose(ctx, clip, ms);
  else drawClip(ctx, clip, ms, poseFrame);
  ctx.restore();
  if (effects && clip.action.startsWith("basic")) {
    const plan = flightPlan(clip.id, origin, target, clip.duration);
    if (plan) {
      const distance =
        70 * Math.hypot(target.x - origin.x, target.y - origin.y);
      if (refined && clip.action === "basicUp" && ms < clip.duration)
        ctx.globalCompositeOperation = "destination-over";
      if (refined) amberFlight(ctx, plan, ms, distance);
      projectile(ctx, clip, plan, ms, distance, refined);
    }
  }
  ctx.restore();
}
