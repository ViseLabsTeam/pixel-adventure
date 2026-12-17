import { frameAt, type SheetClip } from "./clip";
import { drawPlunge } from "./fury-motion";

type Context = CanvasRenderingContext2D;
const buffers = new WeakMap<HTMLCanvasElement, Context>();

// Las máscaras usan las coordenadas de las celdas 256 × 256 de ultimate.gif.
function frame(ctx: Context, clip: SheetClip, index: number) {
  let buffer = buffers.get(ctx.canvas);
  if (!buffer) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    buffer = canvas.getContext("2d", { willReadFrequently: true })!;
    buffers.set(ctx.canvas, buffer);
  }
  const columns = clip.sheet.width / 256;
  buffer.clearRect(0, 0, 256, 256);
  buffer.drawImage(
    clip.sheet,
    (index % columns) * 256,
    Math.floor(index / columns) * 256,
    256,
    256,
    0,
    0,
    256,
    256,
  );
  return buffer;
}

export function drawFury(
  ctx: Context,
  clip: SheetClip,
  t: number,
  flip: number,
) {
  const n = frameAt(clip.delays, t * clip.duration);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2 + 25);
  ctx.scale(flip * clip.scale, clip.scale);
  ctx.translate(-126, -196);
  const ms = t * clip.duration;
  if (ms >= 2520 && ms < 5420) {
    drawPlunge(ctx, clip, ms);
    ctx.restore();
    return;
  }
  const charging = n >= 36 && ms < 2520;
  if (charging) {
    const base = frame(ctx, clip, 35);
    ctx.drawImage(base.canvas, 92, 170, 60, 26, 92, 166, 60, 30);
  }
  const index = charging ? Math.min(n, 48) : ms >= 5420 ? Math.max(n, 145) : n;
  const layer = frame(ctx, clip, index);
  const pixels = layer.getImageData(0, 0, 256, 256);
  const p = pixels.data;
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const x = (i / 4) % 256,
      y = Math.floor(i / 1024);
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2];
    const aura = b > r + 25 && b > 120;
    if (
      x < 55 ||
      x > 175 ||
      y < 55 ||
      (charging &&
        (y >= 173 ||
          (aura && (x < 93 || x > 148 || y > 159)) ||
          (y < 81 && b > r)))
    )
      p[i + 3] = 0;
    if (index >= 145) {
      const margin = Math.min(
        (x - 55) / 32,
        (175 - x) / 24,
        (204 - y) / 10,
        (y - 55) / 22,
      );
      p[i + 3] *= Math.max(0, Math.min(1, margin));
    }
  }
  layer.putImageData(pixels, 0, 0);
  ctx.drawImage(layer.canvas, 0, 0);
  ctx.restore();
}
