export type MoonPoint = { x: number; y: number };

// An itinerary lists the next cells to enter, never the starting cell.
export function moonPath(
  terrain: readonly string[],
  from: MoonPoint,
  to: MoonPoint,
): MoonPoint[] | null {
  const width = terrain[0]?.length;
  if (
    !width ||
    terrain.some((row) => row.length !== width || /[^01]/.test(row))
  )
    return null;
  const open = ({ x, y }: MoonPoint) =>
    Number.isInteger(x) && Number.isInteger(y) && terrain[y]?.[x] === "1";
  if (!open(from) || !open(to)) return null;
  const index = (p: MoonPoint) => p.y * width + p.x;
  const queue = [from];
  const parent = new Map<number, MoonPoint | null>([[index(from), null]]);
  for (let i = 0; i < queue.length; i++) {
    const cell = queue[i];
    const { x, y } = cell;
    if (x === to.x && y === to.y) {
      const path: MoonPoint[] = [];
      let p: MoonPoint | null = cell;
      while (p && p !== from) {
        path.push(p);
        p = parent.get(index(p)) ?? null;
      }
      return path.reverse();
    }
    for (const next of [
      { x, y: y - 1 },
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
    ]) {
      if (!open(next) || parent.has(index(next))) continue;
      parent.set(index(next), cell);
      queue.push(next);
    }
  }
  return null;
}
