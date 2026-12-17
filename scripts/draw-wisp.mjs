import { mkdir } from "node:fs/promises";
import sharp from "sharp";

// Each row is one line of pixels. Both poses share the same starting anchor.
const colors = {
  k: "180f34",
  s: "30205c",
  v: "593099",
  p: "914aea",
  l: "ce94ff",
  b: "147690",
  t: "2ae1d6",
  a: "a1fff5",
  w: "fffefe",
  g: "ffc860",
};
const hood = [
  "....kkk",
  "....kplkkkk",
  ".....kpllllkk",
  "...kkvpppplllkk",
  "..kvppvvvvpppllkk",
  ".kvppvvssssvvppllk",
  ".kpvvssskkkksvvppk",
  "kvvssskkbbbbkkkkvvk",
  "kvskskbbkkkkkkkbksk",
  "kskskbbkkkkkkkkkkk",
  "kskskbkkkkkkkkkkkk",
  "kvkskbkktatkkktatk",
  ".kvksbkkkawtkkkawk",
  ".ksvksbkkktkkkktkk",
  ".kvppkssbkkkkkkbk",
  "..kvlppvsssbbbsk",
  "...ksvpllaglppk",
  "....kssvpgwgsk",
  "....kvsssvgsk",
];
const wisps = [
  "...kpsssvvtsk",
  "..kpvssvppbtk",
  "..kvssvpvvbak",
  ".kvssvpvskbt",
  "kvsvvvsk..t",
  "ksvvsk",
  "kppk",
  "lk",
];
const hand = ["..t.t", ".btat", "ktwwat", ".kbtk"];
const size = 32;
function frame(i, cast) {
  const pixels = Buffer.alloc(size * size * 4);
  const swing = (phase) =>
    Math.round(1.5 * Math.sin((i * Math.PI) / 6 + phase));
  const reach = cast ? [0, -1, -2, -3, -2, 4, 3, 2, 1, 0][i] : 0;
  const x = 6 + Math.round(reach / 2);
  const y = 3 + (cast ? [0, 0, 1, 1, 0, -1, -1, -1, 0, 0][i] : swing(0));
  const flash = cast && (i === 4 || i === 5);
  function stamp(rows, left, top) {
    rows.forEach((row, dy) => {
      [...row].forEach((key, dx) => {
        if (key === ".") return;
        if (
          left + dx < 0 ||
          left + dx >= size ||
          top + dy < 0 ||
          top + dy >= size
        )
          throw new Error("Wisp pixel outside the frame");
        const color = flash
          ? ({ v: "p", p: "l", l: "w", t: "a", a: "w" }[key] ?? key)
          : key;
        pixels.writeUInt32BE(
          parseInt(colors[color] + "ff", 16),
          4 * ((top + dy) * size + left + dx),
        );
      });
    });
  }
  wisps.forEach((row, j) =>
    stamp(
      [row],
      x +
        3 -
        Math.round(j * 0.7) +
        Math.round(((swing(-j / 2) - reach) * j) / 10),
      y + 18 + j,
    ),
  );
  stamp(hood, x, y);
  stamp(
    hand,
    x + 16 + Math.min(reach, 2),
    y + 17 - (cast ? [1, 1, 0, 2, 4, 7, 6, 5, 3, 1][i] : swing(1)),
  );
  stamp(
    hand,
    x - 3 + Math.max(-1, reach),
    y + 17 + (cast ? [1, 0, 1, 2, 1, -3, -3, -2, -1, 1][i] : swing(2)),
  );
  return pixels;
}

const folder = "assets/enemigos/wisp";
await mkdir(folder, { recursive: true });
for (const [name, count, delay] of [
  ["idle", 12, 100],
  ["basic", 10, 80],
]) {
  const frames = Array.from({ length: count }, (_, i) =>
    frame(i, name === "basic"),
  );
  await sharp(Buffer.concat(frames), {
    raw: { width: size, height: size * count, channels: 4, pageHeight: size },
  })
    .gif({
      delay: Array(count).fill(delay),
      keepDuplicateFrames: true,
      dither: 0,
    })
    .toFile(folder + "/" + name + ".gif");
}
