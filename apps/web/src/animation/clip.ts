export type Timing = {
  duration: number;
  delays: number[];
  scale: number;
  originX: number;
  originY: number;
};
export type SheetClip = Timing & {
  sheet: HTMLImageElement | HTMLCanvasElement;
};

export function validTiming(clip: Timing) {
  return (
    clip &&
    Number.isFinite(clip.originX) &&
    Number.isFinite(clip.originY) &&
    Number.isFinite(clip.scale) &&
    clip.scale > 0 &&
    Array.isArray(clip.delays) &&
    clip.delays.length > 0 &&
    clip.delays.every((ms) => Number.isFinite(ms) && ms > 0) &&
    clip.delays.reduce((sum, ms) => sum + ms, 0) === clip.duration
  );
}

export function frameAt(delays: number[], ms: number) {
  for (let i = 0; i < delays.length; i++) {
    if (ms < delays[i]) return i;
    ms -= delays[i];
  }
  return delays.length - 1;
}

// The caller positions and mirrors the canvas at the actor's tile center.
export function drawClip(
  ctx: CanvasRenderingContext2D,
  clip: SheetClip,
  ms: number,
  frame = frameAt(clip.delays, ms),
) {
  const columns =
    ("naturalWidth" in clip.sheet
      ? clip.sheet.naturalWidth
      : clip.sheet.width) / 256;
  const size = 256 * clip.scale;
  ctx.drawImage(
    clip.sheet,
    (frame % columns) * 256,
    Math.floor(frame / columns) * 256,
    256,
    256,
    -clip.originX * size,
    25 - clip.originY * size,
    size,
    size,
  );
}
