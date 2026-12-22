export function pixel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
) {
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.round(x) - radius,
    Math.round(y) - radius,
    2 * radius,
    2 * radius,
  );
}
