import { drawClip, type SheetClip } from "./clip";
import { drawMageEffects } from "./mage-effects";

export const spells: Record<string, string> = {
  basic: "Bola de fuego",
  special: "Hielo",
  ultimate: "Rayo",
};
// La secuencia de fuego tiene el brazo y el proyectil en la misma capa.
// Usamos las poses limpias del regreso para completar la extensión de la mano.
function castFrame(t: number) {
  if (t < 0.28) return Math.floor((t / 0.28) * 26);
  if (t < 0.32) return 89;
  if (t < 0.47) return t < 0.4 ? 49 : 50;
  if (t < 0.51) return 87;
  if (t < 0.83) return 75 + Math.floor(((t - 0.51) / 0.32) * 11);
  return Math.min(95, 86 + Math.floor(((t - 0.83) / 0.17) * 10));
}

const lightColors: Record<string, number[]> = {
  basic: [1, 0.42, 0.12],
  special: [0.42, 0.85, 1],
  ultimate: [0.28, 0.55, 1],
};

// Luz de borde sobre las costuras, los pliegues y el pelo. Mantener el alfa
// de cada píxel para conservar el contorno y el apoyo originales.
function illuminate(
  ctx: CanvasRenderingContext2D,
  action: string,
  t: number,
  flip: number,
  handX: number,
  handY: number,
  casting: boolean,
) {
  const size = 160;
  const left = ctx.canvas.width / 2 - size / 2,
    top = ctx.canvas.height / 2 - 110;
  const image = ctx.getImageData(left, top, size, size);
  const data = image.data;
  const source = data.slice();
  const light = lightColors[action];
  const power = casting
    ? Math.max(0, Math.min(1, (t - 0.3) / 0.17, (0.74 - t) / 0.22))
    : 0;
  const shimmer = 0.5 + 0.5 * Math.cos(t * Math.PI * 4);
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const x = (((i / 4) % size) - size / 2) * flip,
      y = Math.floor(i / 4 / size) - 110;
    const r = data[i],
      g = data[i + 1],
      b = data[i + 2];
    const luma = (r + 2 * g + b) / 4;
    if (luma < 27) continue;
    const topEdge = source[i - size * 4] < r * 0.63;
    const rim =
      source[i + flip * 4 + 3] < 80 || source[i + flip * 4] < r * 0.46;
    const fabric = b > g + 6;
    const brass = r > g + 18 && g > b + 12;
    const highlight = (topEdge ? 19 : 0) + (rim ? 12 : 0);
    const key = 1 + (y + 42) * -0.0015 + (fabric ? 0.08 : 0);
    const glow =
      power * 100 * Math.max(0, 1 - Math.hypot(x - handX, y - handY) / 54) ** 2;
    const gem =
      fabric && r > g + 15 && b > 130 && y < -25 && Math.abs(x) > 12
        ? shimmer * 52
        : 0;
    data[i] =
      r * key +
      (r - luma) * 0.27 +
      highlight * (brass ? 1.55 : 0.85) +
      gem +
      glow * (light?.[0] ?? 0);
    data[i + 1] =
      g * key +
      (g - luma) * 0.22 +
      highlight +
      gem * 0.6 +
      glow * (light?.[1] ?? 0);
    data[i + 2] =
      b * key +
      (b - luma) * 0.34 +
      highlight * (brass ? 0.55 : 1.25) +
      gem +
      glow * (light?.[2] ?? 0);
  }
  ctx.putImageData(image, left, top);
}

export function drawMagePose(
  canvas: HTMLCanvasElement,
  pose: SheetClip,
  action: string,
  ms: number,
  flip: number,
  effects: boolean,
  original: HTMLCanvasElement | null = null,
) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;
  const t = ms / pose.duration;
  const paint = (frame?: number) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.scale(flip, 1);
    ctx.imageSmoothingEnabled = false;
    drawClip(ctx, pose, ms, frame);
    ctx.restore();
  };
  const frame = Object.hasOwn(spells, action) ? castFrame(t) : undefined;
  if (frame === undefined && original) {
    // Compartir la misma rasterización incluso si un lienzo usa la GPU
    // y el otro se lee en CPU para iluminarlo.
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(original, 0, 0);
  } else paint(frame);
  const charging = frame === 49 || frame === 50;
  const handX = charging ? 22 : frame === 89 ? 34 : 40,
    handY = charging ? -37 : frame === 89 ? -27 : -38;
  const cx = canvas.width / 2,
    cy = canvas.height / 2;
  if (frame !== undefined) {
    // Al extender el brazo, conservar el vuelo original de la capa y la
    // luz del cristal. El recorte termina antes de la manga de lanzamiento.
    if (t >= 0.51 && t < 0.83) {
      const source = 53 + Math.floor(((t - 0.51) / 0.32) * 22);
      ctx.save();
      ctx.beginPath();
      ctx.rect(
        cx + flip * 12,
        effects ? 0 : cy - 32,
        -flip * (cx + 12),
        canvas.height,
      );
      ctx.clip();
      paint(source);
      ctx.restore();
    }
    // En las poses 49/50 la llama empieza a 17 px de la base.
    // En la extensión sólo quedan brasas más allá de la punta de los dedos.
    const edge = charging ? 17 : 43;
    ctx.clearRect(cx + flip * edge, 0, flip * cx, canvas.height);
  }
  illuminate(
    ctx,
    action,
    t,
    flip,
    handX,
    handY,
    effects && frame !== undefined,
  );
  return { x: handX * flip, y: handY };
}

export function drawMage(
  canvas: HTMLCanvasElement,
  pose: SheetClip,
  action: string,
  ms: number,
  target: { x: number; y: number },
  effects: boolean,
  original: HTMLCanvasElement | null,
) {
  const hand = drawMagePose(
    canvas,
    pose,
    action,
    ms,
    target.x < 4 ? -1 : 1,
    effects,
    original,
  );
  if (!effects || !hand || !Object.hasOwn(spells, action)) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  drawMageEffects(
    ctx,
    action,
    ms / pose.duration,
    hand.x,
    hand.y,
    (target.x - 4) * 70,
    (target.y - 2) * 70,
  );
  ctx.restore();
}
