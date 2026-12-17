const palette: Record<string, string> = {
  k: "#090d24",
  d: "#151b40",
  s: "#293560",
  b: "#3d5694",
  l: "#799bd7",
  i: "#c1ddff",
  w: "#fffdf0",
  n: "#123d59",
  t: "#146579",
  a: "#199f9f",
  m: "#46e2d1",
  u: "#baffef",
  r: "#532f36",
  c: "#a35b33",
  g: "#eda545",
  h: "#ffe7a1",
  v: "#39205f",
  p: "#69368e",
  f: "#ac54b4",
  j: "#ee8dcc",
  z: "#ffd4ed",
  o: "#cb827b",
  e: "#ffccab",
};
export type Brush = CanvasRenderingContext2D;
export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export function ease(n: number) {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
}
export const { sin, cos, round, PI } = Math;
export function pixels(ctx: Brush) {
  function dot(x: number, y: number, color: string, width = 1, height = 1) {
    ctx.fillStyle = palette[color] ?? color;
    ctx.fillRect(round(x), round(y), width, height);
  }
  function stamp(x: number, y: number, rows: string[]) {
    rows.forEach((row, i) => {
      for (let j = 0; j < row.length; j++)
        if (row[j] !== ".") dot(x + j, y + i, row[j]);
    });
  }
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    color: string,
    size = 1,
  ) {
    const steps = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y), 1)),
      pad = Math.floor(size / 2);
    for (let i = 0; i <= steps; i++)
      dot(
        x + ((X - x) * i) / steps - pad,
        y + ((Y - y) * i) / steps - pad,
        color,
        size,
        size,
      );
  }
  function star(x: number, y: number, c: string, r = 2) {
    line(x - r + 1, y, x + r - 1, y, c);
    line(x, y - r, x, y + r, c);
    dot(x, y, "w");
  }
  function layer(x: number, y: number, fn: () => void, mirror = 1, alpha = 1) {
    ctx.save();
    ctx.translate(round(x), round(y));
    ctx.scale(mirror, 1);
    ctx.globalAlpha *= clamp(alpha);
    fn();
    ctx.restore();
  }
  return { dot, stamp, line, star, layer };
}
export type Ink = ReturnType<typeof pixels>;
export type Motion = {
  time: number;
  wave: number;
  step: number;
  wind: number;
  strike: number;
  lift: number;
  reach: number;
  phase: 1 | 2 | 3;
  walk: boolean;
};
