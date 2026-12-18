import { courtyardSpawns as original } from "./courtyard-placements";

// Conservar las cuatro posiciones del editor, incluso en aventuras guardadas.
export const courtyardSpawns = [
  ...original,
  { x: 7, y: -16 },
  { x: 14, y: -16 },
] as const;
