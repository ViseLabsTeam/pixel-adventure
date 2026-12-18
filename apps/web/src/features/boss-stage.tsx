import { useEffect, useRef } from "react";
import { designs } from "../board/forge-art";

const palette = {
  king: ["#211428", "#933137", "#ffb33d", "#ffebb0"],
  selene: ["#111739", "#563d9b", "#7debf7", "#e4fdff"],
  varkhul: ["#210f20", "#9e2c21", "#ff7628", "#ffe697"],
} as const;
type Lord = keyof typeof palette;

// This stage renders independently of Phaser's loading cycle. The same
// idle poses are used by the battle scene, at their native pixel resolution.
function stage(ctx: CanvasRenderingContext2D, lord: Lord, ms: number) {
  const [night, haze, light, glint] = palette[lord];
  ctx.clearRect(0, 0, 384, 180);
  const draw = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const sky = ctx.createRadialGradient(192, 83, 6, 192, 83, 184);
  sky.addColorStop(0, light);
  sky.addColorStop(0.38, haze);
  sky.addColorStop(1, night);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 384, 180);
  for (let i = 0; i < 86; i++) {
    const x = (i * 71) % 384,
      y = (i * 127) % 119;
    ctx.globalAlpha = 0.45 + 0.38 * Math.sin(ms / 430 + i);
    draw(x, y, i % 5 === 0 ? 2 : 1, 1, glint);
  }
  ctx.globalAlpha = 1;
  // Pixel-stepped sun or crescent, framed by two ruined towers.
  for (let y = -59; y <= 59; y++) {
    const x = Math.round(Math.sqrt(59 * 59 - y * y));
    draw(192 - x, 77 + y, 2 * x, 1, light);
    if (Math.abs(y) < 57)
      draw(193 - x, 77 + y, Math.max(0, 2 * x - 2), 1, glint);
    if (lord === "selene" && Math.abs(y + 3) < 53) {
      const s = Math.round(Math.sqrt(53 * 53 - (y + 3) ** 2));
      draw(201 - s, 77 + y, 2 * s, 1, haze);
    }
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(192, 0);
    ctx.scale(side, 1);
    for (let i = 0; i < 9; i++) {
      const x = 45 + i * 17;
      const y = 86 + Math.floor(21 * Math.sin(i * 3.1 + side + i / 3));
      draw(x, y, 19, 82, night);
      for (let j = 0; j < 4; j++) draw(x + 5 * j, y - 4, 3, 4, night);
      draw(x + 4, y + 6, 2, 6, light);
    }
    for (const x of [85, 143]) {
      const y = x === 85 ? 39 : 9;
      draw(x - 17, y, 34, 155, night);
      draw(x - 17, y, 2, 155, haze);
      for (let j = 0; j < 5; j++) draw(x - 18 + 8 * j, y - 7, 5, 8, night);
      for (let j = 0; j < 3; j++) {
        draw(x - 19, y + j * 36, 38, 3, "#0e0a1a");
        draw(x - 18, y + j * 36, 35, 1, haze);
      }
      draw(x - 7, y + 5, 14, 42, haze);
      draw(x - 7, y + 5, 14, 1, light);
      for (let j = -3; j <= 3; j++)
        draw(x - Math.abs(j), y + 21 + j, Math.abs(j) * 2 + 1, 1, glint);
      for (let j = 0; j < 7; j++)
        draw(x - 7 + j, y + 47 + j, 14 - 2 * j, 1, haze);
    }
    ctx.restore();
  }
  draw(0, 139, 384, 41, "#0b0a18");
  for (let i = 0; i < 5; i++) {
    draw(124 - i * 12, 132 + i * 7, 136 + i * 24, 7, night);
    draw(124 - i * 12, 132 + i * 7, 136 + i * 24, 1, i === 0 ? light : haze);
  }
  for (let i = 0; i < 72; i++) {
    const t = (i * 0.371 + ms / (1500 + 27 * i)) % 1;
    const x = ((i * 97) % 384) + 5 * Math.cos(i + t * 4);
    draw(
      x,
      149 - t * 92,
      (i % 2) + 1,
      i % 4 === 0 ? 3 : 1,
      i % 2 ? glint : light,
    );
  }
  const phase = Math.min(1, ms / 950);
  ctx.save();
  ctx.translate(192, 105 + (1 - phase) ** 2 * (lord === "king" ? 28 : -45));
  ctx.scale(0.96, 0.96);
  ctx.filter = phase < 1 ? "brightness(" + (0.08 + 0.92 * phase) + ")" : "none";
  designs[lord === "king" ? "final-boss" : lord].draw(
    ctx,
    "idle",
    ms,
    70,
    0,
    false,
  );
  ctx.restore();
}

export function BossStage({ lord, still }: { lord: Lord; still: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const start = performance.now();
    stage(ctx, lord, still ? 1200 : 0);
    if (still) return;
    const timer = setInterval(
      () => stage(ctx, lord, performance.now() - start),
      80,
    );
    return () => clearInterval(timer);
  }, [lord, still]);
  return (
    <div className="boss-stage" aria-hidden="true">
      <canvas width={384} height={180} ref={ref} />
    </div>
  );
}
