type Point = { x: number; y: number };

export const fissureBands = [
  [14, 0x471818],
  [10, 0xb53012],
  [6, 0xff701d],
  [2, 0xffed94],
] as const;

export function fissureFrame(ms: number) {
  return Math.floor(ms / 85);
}

export function fissureTile(
  { x, y }: Point,
  index: number,
  frame: number,
  vertical = false,
) {
  const phase = index * 2.4 + frame * 0.53;
  const point = (u: number, v: number) =>
    vertical ? { x: x + v, y: y + u } : { x: x + u, y: y + v };
  const seam = [-35, -24, -12, 0, 12, 24, 35].map((u, i) =>
    point(
      u,
      i === 0 || i === 6 ? 0 : Math.round(7 * Math.sin(index * 3 + i * 4)),
    ),
  );
  const branches = [
    [seam[2], point(-6, 23)],
    [seam[4], point(6, -23)],
  ];
  const embers = Array.from({ length: 5 }, (_, i) => {
    const heat = (frame / 12 + index * 0.37 + i * 0.62) % 1;
    return {
      px: seam[i + 1].x + 4 * Math.sin(phase + i),
      py: seam[i + 1].y - 23 * heat,
      alpha: 1 - heat,
    };
  });
  return { seam, branches, embers, glow: 0.22 + 0.06 * Math.sin(phase) };
}

export function drawFissure(
  ctx: CanvasRenderingContext2D,
  centers: Point[],
  ms: number,
) {
  const frame = fissureFrame(ms);
  const vertical = centers.length > 1 && centers[0].x === centers[1].x;
  ctx.save();
  centers.forEach((center, index) => {
    const { seam, branches, embers, glow } = fissureTile(
      center,
      index,
      frame,
      vertical,
    );
    ctx.globalAlpha = 0.65;
    ctx.fillStyle = "#431b18";
    ctx.beginPath();
    ctx.roundRect(center.x - 33, center.y - 33, 66, 66, 8);
    ctx.fill();
    ctx.globalAlpha = glow;
    ctx.fillStyle = "#ff5009";
    ctx.beginPath();
    ctx.arc(center.x, center.y, 32, 0, 2 * Math.PI);
    ctx.fill();
    ctx.globalAlpha = 1;
    for (const [width, color] of fissureBands) {
      ctx.strokeStyle = "#" + color.toString(16);
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(seam[0].x, seam[0].y);
      for (const p of seam.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.lineWidth = width / 2;
      ctx.beginPath();
      for (const [start, end] of branches) {
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
      }
      ctx.stroke();
    }
    for (const { px, py, alpha } of embers) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "#ff4a0a";
      ctx.beginPath();
      ctx.moveTo(px - 5, py + 6);
      ctx.lineTo(px + 4, py + 6);
      ctx.lineTo(px + 3, py - 9);
      ctx.fill();
      ctx.fillStyle = "#ffe37e";
      ctx.fillRect(px - 1, py - 3, 3, 6);
    }
  });
  ctx.restore();
}
