import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
const root = "assets/druida";
const dir = root + "/generated";
const walks = {
  walk: "Elyra_D_derecha.gif",
  walkUp: "Elyra_W_arriba.gif",
  walkDown: "Elyra_S_abajo.gif",
};
// Cada píxel de la ilustración ocupa seis píxeles del GIF fuente.
const raw = { width: 128, height: 128, channels: 4 };
async function decode(name) {
  const data = await sharp(root + "/" + name, { animated: true })
    .ensureAlpha()
    .raw()
    .toBuffer();
  return Array.from({ length: 12 }, (_, i) => {
    const frame = Buffer.alloc(120 * 80 * 4);
    for (let y = 0; y < 80; y++)
      for (let x = 0; x < 120; x++) {
        const from = ((480 * i + y * 6 + 3) * 720 + 6 * x + 3) * 4;
        frame.writeUInt32BE(data.readUInt32BE(from), 4 * (y * 120 + x));
      }
    return frame;
  });
}
const { round, sin, cos, PI } = Math;
const arc = (t, start, end) =>
  t > start && t < end ? sin((PI * (t - start)) / (end - start)) ** 2 : 0;
// Paleta de cuero, latón, lino, follaje y terciopelo. Se mantienen los
// colores de las fuentes como núcleo y se añaden luces y tonos intermedios.
// En la ficha y en las caminatas se comparte la paleta del tablero.
const tone = new Map([
  [0xffad5fff, 0xedba91ff],
  [0xe5803bff, 0xcb7a50ff],
  [0xb64012ff, 0x964224ff],
  [0x8b2b10ff, 0x602c26ff],
  [0xde5e19ff, 0xb16537ff],
  [0x70991dff, 0x5b7b44ff],
  [0xa3c635ff, 0x89ac5fff],
  [0x416219ff, 0x344930ff],
  [0x8c411fff, 0x69412eff],
  [0xaf5926ff, 0x94583cff],
  [0xfab539ff, 0xe7ac54ff],
  [0xd58137ff, 0xb56f3bff],
  [0x16e7c6ff, 0x38d4bcff],
  [0x02af94ff, 0x1b9985ff],
]);
const ink = 0x150e17ff;
const palette = Object.fromEntries(
  Object.entries({
    x: "150e17",
    s: "2c1e2b",
    S: "443040",
    t: "604456",
    a: "2a2128",
    b: "463034",
    c: "624032",
    d: "875136",
    e: "ba7850",
    f: "daae77",
    o: "986b46",
    g: "c99050",
    G: "f2d592",
    w: "fff4ca",
    v: "09202a",
    V: "0e3438",
    u: "125049",
    U: "247063",
    r: "469078",
    R: "83c197",
    n: "244323",
    m: "435e34",
    l: "70991d",
    L: "a3c635",
    h: "bfd979",
    i: "ad5739",
    j: "c98359",
    k: "f4be8c",
    K: "ffe5b1",
    Q: "32edc9",
    W: "b2ffec",
  }).map(([k, v]) => [k, parseInt(v + "ff", 16)]),
);
function pose(frame, action, i, count) {
  const pixels = Buffer.alloc(128 * 128 * 4);
  function dot(x, y, color) {
    x = round(x) + 4;
    y = round(y) + 24;
    if (x >= 0 && x < 128 && y >= 0 && y < 128)
      pixels.writeUInt32BE(tone.get(color) ?? color, 4 * (y * 128 + x));
  }
  const source = (x, y) => frame.readUInt32BE((120 * y + x) * 4);
  const walk = action.startsWith("walk");
  const idle = action === "idle";
  const t = i / (idle || walk ? count : count - 1),
    cycle = 2 * PI * t;
  const breath = idle ? sin(cycle) : 0;
  const cast = !idle && !walk;
  const wind = cast ? arc(t, 0, 0.38) : 0;
  const strike = cast ? arc(t, 0.24, 0.64) : 0;
  const bloom = action === "ultimate" ? arc(t, 0.06, 0.84) : 0;
  const rootStrike = action === "special" ? arc(t, 0.29, 0.71) : 0;
  const release = cast ? arc(t, 0.27, 0.53) : 0;
  const follow = cast ? arc(t, 0.46, 0.9) : 0;
  const lean = round(-3 * wind + 3 * strike - 3 * bloom - 2 * follow);
  const bob = round(0.7 * breath + 2 * wind + 3 * rootStrike - 2 * bloom);
  const gripX = 75 + round(lean + 4 * strike + 2 * bloom + 3 * rootStrike);
  const gripY =
    39 + round(bob - 6 * wind - 14 * bloom + rootStrike - 4 * strike);
  const angle =
    0.04 * (1 - strike) +
    0.018 * breath -
    0.02 * wind +
    0.34 * strike -
    0.27 * rootStrike -
    0.22 * bloom;
  const light =
    0.25 + 0.14 * sin(cycle - 1) + 0.5 * wind + 0.8 * release + 0.65 * bloom;
  const rgba = (c) => (typeof c === "string" ? palette[c] : c);
  function stamp(x, y, rows) {
    rows.forEach((row, j) =>
      [...row].forEach((c, k) => {
        if (c !== ".") dot(x + k, y + j, palette[c]);
      }),
    );
  }
  function line(col, x0, y0, x1, y1, r = 0) {
    const length = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let j = 0; j <= length; j++)
      for (let dx = -r; dx <= r; dx++)
        for (let dy = -r; dy <= r; dy++) {
          if (dx * dx + dy * dy <= r * r + 0.5)
            dot(
              x0 + ((x1 - x0) * j) / length + dx,
              y0 + ((y1 - y0) * j) / length + dy,
              rgba(col),
            );
        }
  }
  // Mantener intactos los cuatro originales y su dirección de marcha.
  if (walk) {
    for (let y = 0; y < 80; y++)
      for (let x = 0; x < 120; x++) {
        const color = source(x, y);
        if (color) dot(x, y, color);
      }
    return pixels;
  }
  // El apoyo se ensancha al lanzar, conservando la planta de las dos botas.
  function leg(far) {
    const side = far ? 1 : -1;
    const ankle = 59 + side * (5 + round(2 * strike + rootStrike + 2 * bloom));
    const knee = ankle + round(1 + wind + 2 * rootStrike + strike);
    const heel = far ? 74 : 75;
    const hip = 59 + side * 3;
    line("x", hip, 48, knee, 59, 5);
    line(far ? "s" : "S", hip, 48, knee, 59, 4);
    line(far ? "S" : "t", hip + 1, 51, knee + 1, 59, 2);
    line("x", knee, 59, ankle, heel - 3, 4);
    line(far ? "a" : "b", knee, 59, ankle, heel - 3, 3);
    line(far ? "b" : "c", knee + 1, 59, ankle + 1, heel - 3, 2);
    line(far ? "c" : "d", knee + 2, 60, ankle + 2, heel - 5);
    stamp(
      knee - 5,
      58,
      far
        ? [
            ".xxxxxxxxx.",
            "xabbcccccbx",
            "xabbcccccax",
            "xaaaabbaaax",
            ".xxxxxxxxx.",
          ]
        : [
            ".xxxxxxxxx.",
            "xbcdeeeefdx",
            "xbccdddddcx",
            "xbbbcccccbx",
            ".xaaaaaaax.",
          ],
    );
    line("a", knee - 3, 64, ankle + 2, 66);
    line("a", knee - 3, 65, ankle + 2, 67);
    stamp(ankle + 1, 65, ["og", "Go"]);
    stamp(
      ankle - 4,
      heel - 5,
      far
        ? [
            "xabbbcccx....",
            "xabbccccxx...",
            "xabbccccccxx.",
            "xaabbbbcccbbx",
            "xaaaaaaaaaaax",
            "xxxxxxxxxxxxx",
          ]
        : [
            "xabccddcx....",
            "xabccdddxx...",
            "xabccdeeefdx.",
            "xabbccddddcbx",
            "xaaaaabbbbbax",
            "xxxxxxxxxxxxx",
          ],
    );
  }
  leg(true);
  leg(false);
  const y0 = round(bob * 0.5);
  stamp(48, 42 + y0, [
    "......xxxxxxxxxxxx.....",
    ".....xvVuuuuuUUUuUx....",
    "....xvVuuUruuUuUuUx....",
    "....xvVuUuuuuUuUuUx....",
    "...xvVVUuuvVuUuUuUgx...",
    "...xvVuUuvvVuUuUuugx...",
    "..xvVVUuuvvVuUuUuugx...",
    "..xvVuUuvvVVUuuUuUgx...",
    ".xvVuUuvvvVuUuuUuugux..",
    ".xvVuuuvvVuUuUUuUUgux..",
    "xvVuuuvVuuUugGoogGguux.",
    "xvVuUuggooggVVxxxxGGgx.",
    "xvooggVVVxxxxx....xxx..",
    "xgVVVxxxx..............",
    "xxxxx..................",
  ]);
  // El hombro lejano y la mano que agarra la vara están detrás del manto.
  function sleeve(x, y, elbowX, elbowY, endX, endY, far) {
    for (const [r, c] of [
      [4, "x"],
      [3, far ? "v" : "V"],
      [2, far ? "V" : "u"],
    ])
      line(c, x, y, elbowX, elbowY, r);
    line("U", x + 2, y, elbowX + 1, elbowY);
    for (const [r, c] of [
      [3, "x"],
      [2, far ? "b" : "c"],
    ])
      line(c, elbowX, elbowY, endX, endY, r);
    line(far ? "c" : "d", elbowX, elbowY - 1, endX, endY - 1);
    line("e", elbowX, elbowY - 2, (elbowX + endX) / 2, (elbowY + endY) / 2 - 2);
    const dx = endX - elbowX,
      dy = endY - elbowY,
      len = Math.hypot(dx, dy) || 1;
    for (const along of [0.28, 0.72]) {
      const bx = elbowX + dx * along,
        by = elbowY + dy * along;
      line(
        "o",
        bx - (2 * dy) / len,
        by + (2 * dx) / len,
        bx + (2 * dy) / len,
        by - (2 * dx) / len,
      );
      dot(bx + dy / len, by - dx / len, palette.G);
    }
  }
  sleeve(
    64 + lean,
    34 + bob,
    69 + lean,
    40 + bob - round(6 * bloom + 3 * wind),
    gripX,
    gripY,
    true,
  );
  stamp(51 + lean, 29 + bob, [
    "...xxxxxxxxxxx..",
    "..xvVuUURRUUUux.",
    ".xvVVuuuurUUUuux",
    ".xvVVVuuuUUUUuux",
    ".xvVVVuuuUUUuux.",
    ".xvVvVuuuUUUuux.",
    ".xvvvVuuuuUuUux.",
    ".xvvvVuuuuUuUux.",
    ".xvvvVuuuuUuUux.",
    ".xvvvVuuuuUuUux.",
    ".xvvvVuuuuUuUux.",
    ".xvvvVuuguugUux.",
    ".xvvvVuuguugUux.",
    ".xvvvVuuguugUux.",
    ".xvvvVuuguugUux.",
    "..vvvvuuuUuUux..",
  ]);
  stamp(51, 40 + y0, [
    ".xxxxxxxxxxxxxxxx.",
    "xabcccccccccgGGgxx",
    "xabbccccccccgaagbx",
    "xaaabbbbbbbboggobx",
    ".xxxxxxxxxxxxxxxx.",
  ]);
  stamp(61, 44 + y0, [
    ".xxxxx.",
    "xcedecx",
    "xdgGgdx",
    "xcogocx",
    "xbbccbx",
    ".xxxxx.",
  ]);
  // El giro de la mano rota el bastón entero sin levantar los pies.
  for (let y = -14; y < 80; y++)
    for (let x = 46; x < 110; x++) {
      const a = x - gripX,
        b = y - gripY;
      const sx = round(76 + cos(angle) * a + sin(angle) * b),
        sy = round(39 - sin(angle) * a + cos(angle) * b);
      if (
        sy < 13 ||
        sy > 72 ||
        sx < (sy <= 36 ? 69 : sy <= 42 ? 74 : sy <= 68 ? 74 : 78)
      )
        continue;
      let c = source(sx, sy);
      if (c === 0x8c411fff && source(sx + 1, sy) === ink) c = palette.e;
      if (c === 0x642f1cff && source(sx - 1, sy) === ink) c = palette.b;
      if (sy === 31 && sx > 73 && c && c !== ink) c = palette.G;
      if (sy === 32 && sx > 73 && c && c !== ink) c = palette.o;
      if (sy >= 20 && sy <= 25 && (c === 0x16e7c6ff || c === 0x95ffe1ff)) {
        c = light > 0.79 ? 0xf4fff5ff : light > 0.36 ? palette.W : palette.Q;
      }
      if (c) dot(x, y, c);
    }
  stamp(gripX - 2, gripY - 2, [
    ".xxxx.",
    "xjKKkx",
    "xjkkjx",
    "xjjkjx",
    ".xiix.",
  ]);
  // La mano libre primero se recoge, luego traza el gesto de la técnica.
  const lift = round(13 * bloom + 6 * strike + 4 * wind + 2 * rootStrike);
  const reach = round(9 * bloom + 6 * strike + 3 * wind + 3 * rootStrike);
  const hx = 56 + lean + reach,
    hy = 50 + bob - lift;
  sleeve(
    55 + lean,
    34 + bob,
    53 + lean + round(reach / 2),
    42 + bob - round(lift / 3),
    hx,
    hy,
    false,
  );
  stamp(
    hx - 2,
    hy - 2,
    lift > 8
      ? ["..xx.x.", ".xKxxkx", "xikkkx.", "xjjjx..", ".xxx..."]
      : [".xxx..", "xjkkx.", "xjkkkx", "xijkxx", "xijjx.", ".xxx.."],
  );
  // Hombreras independientes sobre las mangas para evitar juntas visibles.
  stamp(49 + lean, 27 + bob, [
    ".......xxxxxxxx.....",
    ".....xxmLLhlLLlxx...",
    "....xmmLlllmmlLLLx..",
    "...xmlLlllmnnmmlLLx.",
    "..xmlLllmmnllhLmnlgx",
    ".xmlLllmnnlLLlmngGGx",
    ".xmllmnnlLllmmnxgQgx",
    "xmmnnmlLllmmnlmx.ogx",
    "xnmlLllmmnnlLmx..xx.",
    "xmlLlmmnnmlmlx......",
    "xmllmnnlmnnmx.......",
    "xmmnxllmxnmx........",
    "xmnxlmnx.xx.........",
    ".xx.nxx.............",
  ]);
  for (let y = 4; y <= 51; y++)
    for (let x = 40; x <= 67; x++) {
      if (y === 27 && x > 60) continue;
      if (
        y >= 28 &&
        x > (y <= 29 ? 53 : y <= 32 ? 51 : y <= 40 ? 49 : y <= 45 ? 48 : 46)
      )
        continue;
      const c = source(x, y);
      if (!c) continue;
      const tail = y > 27;
      const sway = tail
        ? round(
            ((y - 27) / 24) * (1.2 * sin(cycle - 0.8) - 3 * strike - 5 * bloom),
          )
        : 0;
      const blink = (idle && i === 8) || wind > 0.75 || bloom > 0.85;
      const eye = blink && x >= 63 && x <= 64 && y >= 21 && y <= 22;
      let lit = c;
      if (c === 0xb64012ff && source(x - 1, y) === ink) lit = palette.e;
      if (c === 0xde5e19ff) lit = palette.e;
      if (c === 0xffad5fff && source(x + 1, y) === ink) lit = palette.k;
      if (c === 0xfab539ff && source(x, y - 1) === ink) lit = palette.w;
      dot(x + lean + sway, y + bob, eye ? (y === 22 ? ink : palette.k) : lit);
    }
  return pixels;
}
const clips = {
  idle: [12, 1600],
  walk: [12, 2000],
  walkUp: [12, 2000],
  walkDown: [12, 2000],
  basic: [12, 1440],
  special: [16, 1920],
  ultimate: [24, 2640],
};
export async function prepareDruid() {
  await mkdir(dir, { recursive: true });
  const animations = {};
  const lateral = await decode(walks.walk);
  for (const [action, [count, duration]] of Object.entries(clips)) {
    const original =
      walks[action] && action !== "walk"
        ? await decode(walks[action])
        : lateral;
    const indices = Array.from({ length: count }, (_, i) => i);
    const delays = indices.map(
      (i) =>
        round(((i + 1) * duration) / count) - round((i * duration) / count),
    );
    const frames = [],
      portraits = [];
    for (const i of indices) {
      const data = pose(original[walks[action] ? i : 0], action, i, count);
      const image = sharp(data, { raw });
      if (action === "idle")
        portraits.push(
          await image
            .clone()
            .extract({ left: 33, top: 24, width: 62, height: 80 })
            .resize(248, 320, { kernel: "nearest" })
            .raw()
            .toBuffer(),
        );
      frames.push({
        input: await image
          .resize(256, 256, { kernel: "nearest" })
          .png()
          .toBuffer(),
        left: (i % 16) * 256,
        top: Math.floor(i / 16) * 256,
      });
    }
    if (action === "idle") {
      await sharp(frames[0].input)
        .trim({ background: "#00000000", threshold: 1 })
        .resize({ height: 320, kernel: "nearest" })
        .png()
        .toFile(dir + "/portrait.png");
      await sharp(Buffer.concat(portraits), {
        raw: { width: 248, height: 320 * count, channels: 4, pageHeight: 320 },
      })
        .webp({ lossless: true, loop: 0, delay: delays })
        .toFile(dir + "/idle-portrait.webp");
    }
    await sharp({
      create: {
        width: 4096,
        height: 256 * Math.ceil(count / 16),
        channels: 4,
        background: "#00000000",
      },
    })
      .composite(frames)
      .png()
      .toFile(dir + "/" + action + ".png");
    animations[action] = {
      count,
      delays,
      duration,
      originX: 0.5,
      originY: 100 / 128,
      scale: 104 / 144,
      source: walks[action] ?? action + ".png",
      indices,
    };
  }
  await writeFile(
    dir + "/animations.json",
    JSON.stringify(animations, null, 2) + "\n",
  );
}
