import { useEffect, useRef } from "react";
import { designs } from "../board/forge-art";

const palette = {
  host: ["#120d21", "#421d45", "#b5824d", "#ffe5a2"],
  king: ["#211428", "#933137", "#ffb33d", "#ffebb0"],
  selene: ["#111739", "#563d9b", "#7debf7", "#e4fdff"],
  varkhul: ["#210f20", "#9e2c21", "#ff7628", "#ffe697"],
} as const;
type Lord = keyof typeof palette;

function cardTable(
  ctx: CanvasRenderingContext2D,
  ms: number,
  draw: (x: number, y: number, w: number, h: number, color: string) => void,
) {
  const bronze = "#c08f53",
    wine = "#781736",
    felt = "#0d4037",
    shadow = "#120f20";
  // Cortinados y dos hileras de luces flotantes en el salón de apuestas.
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(192, 0);
    ctx.scale(side, 1);
    for (let i = 0; i < 10; i++) {
      const h = 7 + i * i * 1.85;
      draw(i * 20, 0, 20, h, i % 2 ? "#39132e" : "#591731");
      draw(i * 20, h, 20, 2, bronze);
      draw(i * 20 + 9, h + 2, 2, 4, "#ffcc68");
    }
    for (let i = 0; i < 5; i++) {
      const x = 42 + i * 29,
        y = 41 + 10 * Math.sin(i * 4 + ms / 580);
      draw(x, y - 60, 1, 58, bronze);
      draw(x - 3, y - 3, 7, 10, "#48204d");
      draw(x - 2, y - 4, 5, 10, "#bf83f1");
      draw(x - 1, y - 2, 3, 6, "#fff1ca");
      draw(x - 2, y + 7, 5, 1, bronze);
    }
    ctx.restore();
  }
  draw(0, 113, 384, 67, shadow);
  for (let i = 0; i < 10; i++) {
    draw(85 - i * 9, 114 + i * 5, 214 + i * 18, 5, bronze);
    draw(89 - i * 9, 114 + i * 5, 206 + i * 18, 5, i % 2 ? felt : "#10493e");
  }
  draw(81, 114, 222, 2, "#ffe89e");
  draw(0, 164, 384, 3, bronze);
  // Los naipes se reparten por pares desde la mano del jefe.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 ? 1 : -1,
      index = Math.floor(i / 2);
    const t = Math.min(1, Math.max(0, (ms - index * 125) / 710));
    const x = 192 + side * (38 + index * 22) * (1 - (1 - t) ** 3);
    const y =
      89 +
      26 * t -
      23 * Math.sin(Math.PI * t) +
      index * 4 +
      Math.sin(i + ms / 380) * 3;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(side * ((1 - t) * Math.PI + (index - 2) * 0.13));
    draw(-10, -14, 20, 28, shadow);
    draw(-9, -13, 18, 26, bronze);
    draw(-8, -12, 16, 24, "#ffe7b4");
    const ink = (i + index) % 2 ? wine : shadow;
    draw(-7, -11, 2, 3, ink);
    draw(5, 8, 2, 3, ink);
    for (let j = -5; j <= 5; j++)
      draw(-5 + Math.abs(j), j, 11 - 2 * Math.abs(j), 1, ink);
    if (ink === shadow) draw(-2, 5, 5, 2, ink);
    ctx.restore();
  }
}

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
  if (lord === "host") cardTable(ctx, ms, draw);
  else {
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
