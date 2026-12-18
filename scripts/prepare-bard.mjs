// An original 64-pixel minstrel. The drawing grid uses the centre of the
// stance as x = 0 and the soles as y = 63. All motion is articulated here.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const palette = {
  x: "160f21",
  X: "301931",
  A: "4e263d",
  B: "70283c",
  C: "8e3945",
  D: "ba5050",
  E: "dc8a72",
  p: "282038",
  q: "463559",
  r: "6b5278",
  s: "a36791",
  a: "341c23",
  b: "50312b",
  c: "704636",
  d: "a66b41",
  e: "bb8959",
  f: "d7ae77",
  o: "9e5433",
  g: "c79860",
  G: "f5cf85",
  H: "fff5c3",
  h: "a45441",
  i: "bb815c",
  j: "ebbc93",
  k: "ffe3ad",
  u: "174055",
  v: "15717c",
  w: "409c98",
  y: "7ce8ca",
  z: "ddffe6",
  m: "564057",
  n: "9e7480",
  l: "d6ada3",
  L: "ffe4bf",
  W: "fff7de",
};
const colors = Object.fromEntries(
  Object.entries(palette).map(([k, c]) => [k, Buffer.from(c + "ff", "hex")]),
);
const size = 128;
const raw = { width: size, height: size, channels: 4 };
const round = Math.round;

function grid() {
  const data = Buffer.alloc(size * size * 4);
  function dot(x, y, color) {
    if (color === "." || color === " ") return;
    const offset = ((round(y) + 32) * size + round(x) + 64) * 4;
    colors[color].copy(data, offset);
  }
  function stamp(x, y, rows) {
    rows.forEach((row, j) =>
      [...row].forEach((color, i) => dot(x + i, y + j, color)),
    );
  }
  function line(color, x1, y1, x2, y2, width = 1) {
    const steps = Math.max(
      1,
      Math.ceil(Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2))),
    );
    const radius = (width - 1) / 2;
    for (let i = 0; i <= steps; i++) {
      const x = x1 + ((x2 - x1) * i) / steps,
        y = y1 + ((y2 - y1) * i) / steps;
      for (let j = -radius; j <= radius; j++)
        for (let k = -radius; k <= radius; k++) {
          if (j * j + k * k <= (radius + 0.3) ** 2) dot(x + k, y + j, color);
        }
    }
  }
  function poly(color, ...points) {
    const ys = points.filter((_, i) => i % 2);
    for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
      const intersections = [];
      for (let i = 0; i < points.length; i += 2) {
        const j = (i + 2) % points.length;
        const dy = points[j + 1] - points[i + 1];
        if (
          !dy ||
          y < Math.min(points[i + 1], points[j + 1]) ||
          y >= Math.max(points[i + 1], points[j + 1])
        )
          continue;
        intersections.push(
          points[i] + ((points[j] - points[i]) * (y - points[i + 1])) / dy,
        );
      }
      intersections.sort((a, b) => a - b);
      for (let i = 0; i < intersections.length; i += 2)
        line(color, intersections[i], y, intersections[i + 1], y);
    }
  }
  return { data, dot, stamp, line, poly };
}

// Head turned towards the target, singing during the attack.
const profile = [
  "..xxxxxxxxxxxxx.",
  ".xacbabbchiiijx.",
  ".xbcbabchbbbbbxx",
  ".xabcbabijjkkjkx",
  "xabbabchijWuwxjx",
  "xbcbiihbijWuvxjx",
  "xabijjhbijkkjjjx",
  ".xbihibchjjjjjkkx",
  ".xaGbabbijjccbjx",
  "xabgabcihcbabbbx",
  "xbbcxabhijjjjjx.",
  "xaabaxhhijibabx.",
  ".xxaxxhhiibaax..",
  "...xahiihhxbx...",
  "....xxxxxxxx....",
];
const front = [
  ".xxxxxxxxxxxxxxx.",
  ".xcbaabchicbbcax.",
  ".xbcbccihijicbax.",
  "xacbabbjjjjbabcbx",
  "xbbiWuvxjjuvWjbbx",
  "xaihWuvxjjxvWijax",
  "xabijjjjjjkjjjiabx",
  "xaGhijjijjjjijhax",
  "xabihbcbcccbbihax",
  "xaxaibbijjjbbiaxx",
  ".xaxhijjjjjjihxx.",
  "...xhhjibaajhx...",
  "....xiihbbbhx....",
  "....xhhiabihx....",
  ".....xxxxxxx.....",
];
const hair = [
  "..xxxxxxxxxxxxx..",
  ".xabccddcbcbcbbx.",
  ".xbcbbcbbccbcbax.",
  "xaccbbcabcbbabcbx",
  "xbababccaabcabbax",
  "xabbbcbabbaccacbx",
  "xabacbabbaaabbbax",
  ".xaabcbaabacbaax.",
  "xxbcabaccbaabbcbx",
  "xabbbbaabaaaxbbax",
  ".xxbaaabbaabaxbax",
  "..xaaaaaxbaax.xx.",
  "..xxaaxx.axxx....",
  "...xxx...........",
];
const hat = [
  "............xxxxxxx.......",
  "........xxxxDDCCCCCxx.....",
  "......xxDDCCCCCCBCCCBx....",
  ".....xCCCCCBBBBAABBCCBx...",
  "....xCBBBBAAAAABBABBBBxx..",
  "...xCBAAAAABBooogggGGGGx..",
  "...xBAAAoogGGGGGgggoogox..",
  "...xABogGGggoooAAABCCCDDxx",
  "..xxBggoBAAABCCCDDDEEDDDDx",
  "xxCCDCCCDDDDDDCCBBBAAAxxx.",
  "xDEDDDCCCBBBAAAxxxxxxx....",
  ".xCCBAAxxxxxxx............",
  "..xxxxx...................",
];

function head(g, pose) {
  const { dx: x, bob, tilt, direction, blink, singing, flutter } = pose;
  const y = bob + tilt,
    back = direction === "back",
    forward = direction === "front";
  g.stamp(x - 8, y + 10, back ? hair : forward ? front : profile);
  if (blink && !back && !forward) g.stamp(x + 2, y + 14, ["jjjj", "bbbb"]);
  if (!forward && !back && !blink) g.dot(x + 3, y + 14, "W");
  if (singing) g.stamp(x + 3, y + 20, ["WWWx", "aCDx", "bbbx"]);
  g.stamp(x - 13, y + 1, hat);
  if (!back) g.stamp(x - 7, y + 17, [".G.", "g.g", ".G."]);
  // The springy peacock plume trails the motion of the head.
  const t = round(flutter);
  // Recoger la pluma sobre la copa, sin ocultar el broche.
  g.poly(
    "x",
    x - 6,
    y + 10,
    x - 9,
    y + 4,
    x - 14,
    y + 2 + t,
    x - 17,
    y + 3 + t,
    x - 20,
    y + 7 + t,
    x - 19,
    y + 12 + t,
    x - 16,
    y + 9 + t,
    x - 13,
    y + 9 + t,
    x - 14,
    y + 7 + t,
    x - 11,
    y + 8,
    x - 7,
    y + 11,
  );
  g.poly(
    "v",
    x - 7,
    y + 9,
    x - 10,
    y + 5,
    x - 14,
    y + 3 + t,
    x - 17,
    y + 4 + t,
    x - 19,
    y + 8 + t,
    x - 19,
    y + 11 + t,
    x - 16,
    y + 8 + t,
    x - 15,
    y + 8 + t,
    x - 15,
    y + 6 + t,
    x - 11,
    y + 7,
  );
  g.line("w", x - 18, y + 6 + t, x - 15, y + 4 + t, 3);
  g.line("y", x - 16, y + 4 + t, x - 13, y + 4 + t);
  g.line("z", x - 15, y + 4 + t, x - 15, y + 4 + t);
  g.line("u", x - 17, y + 7 + t, x - 13, y + 5 + t);
  g.line("y", x - 12, y + 5 + t, x - 7, y + 9);
  g.stamp(x - 9, y + 7, [".xxx.", "xGGgx", "xHygx", "xgvox", ".xxx."]);
  g.line("E", x - 3, y + 3, x + 3, y + 2);
  g.line("G", x + 4, y + 6, x + 7, y + 6);
  if (pose.energy > 0.5) {
    g.line("H", x + 6, y + 6, x + 8, y + 6);
    g.line("E", x + 5, y + 9, x + 9, y + 9);
    g.dot(x - 7, y + 9, "W");
  }
}

function leg(g, pose, side) {
  const { direction, step, lift, bob, stance } = pose;
  const lateral = direction === "right";
  const hip = 3 * side;
  const high = round(Math.max(0, lift * side) * 4);
  const stride = step * side;
  const ankle = lateral
    ? round(pose.walking ? stride * 10 : (5 + stance) * side)
    : side * 5;
  const sole = lateral ? 63 - high : 63 - high - round(1.8 * (1 - stride));
  const kneeX = round((hip + ankle) / 2) + (lateral ? 1 + high : 0);
  const kneeY = round((sole + 40 + bob) / 2) - 1;
  const near = side < 0 || !lateral;
  const path = (ink, width, offset = 0) => {
    g.line(ink, hip + offset, 38 + bob, kneeX + offset, kneeY, width);
    g.line(ink, kneeX + offset, kneeY, ankle + offset, sole - 4, width);
  };
  path("x", 8);
  path("p", 6);
  path(near ? "q" : "X", 3, 1);
  if (near) g.line("r", hip + 2, 43 + bob, kneeX + 2, kneeY - 2);
  // Soft turned leather cuff, crossed straps, toe and stacked heel.
  g.line("x", ankle, sole - 4, kneeX, kneeY + 2, 7);
  g.line("b", ankle, sole - 4, kneeX, kneeY + 2, 5);
  g.line("c", ankle + 1, sole - 4, kneeX + 1, kneeY + 2, 2);
  g.stamp(kneeX - 4, kneeY, [
    "xxxxxxxxx",
    "xaccdddcx",
    "xabcccbax",
    ".xbbbcbx.",
  ]);
  const strap = round((kneeX + ankle) / 2);
  g.line("a", strap - 2, kneeY + 4, strap + 2, kneeY + 6);
  g.dot(strap + 2, kneeY + 5, "g");
  g.line("o", kneeX - 2, kneeY + 2, kneeX + 1, kneeY + 2);
  g.dot(kneeX + 1, kneeY + 2, "G");
  const boot =
    direction === "back"
      ? [".xabccx.", ".xabcax.", ".xbbbax.", "xaaaaaax", "xxxxxxxx"]
      : [
          ".xabccx....",
          ".xabcddxx..",
          ".xabbcdddx.",
          "xaaaaabbbbx",
          "xxxxxxxxxxx",
        ];
  boot.forEach((row, j) =>
    [...row].forEach((color, i) =>
      g.dot(ankle + (i - 3) * (lateral ? 1 : side), sole - 4 + j, color),
    ),
  );
}

function cloak(g, pose) {
  const { dx: x, bob: y, flutter, direction, stance } = pose;
  const edge = round(flutter * 2) - stance;
  if (direction === "back" || direction === "front") {
    g.poly(
      "x",
      x - 8,
      y + 25,
      x + 8,
      y + 25,
      13 + edge,
      y + 46,
      7 + edge,
      y + 51,
      -2 + edge,
      y + 50,
      -8 + edge,
      y + 52,
      -13 + edge,
      y + 45,
    );
    g.poly(
      "p",
      x - 7,
      y + 25,
      x + 7,
      y + 25,
      12 + edge,
      y + 46,
      7 + edge,
      y + 50,
      -2 + edge,
      y + 49,
      -8 + edge,
      y + 51,
      -12 + edge,
      y + 45,
    );
    for (let i = -1; i <= 1; i++) {
      const hem = i * 7 + edge;
      g.poly("q", x + i * 4, y + 26, hem + 4, y + 47, hem - 3, y + 48);
      g.poly("r", x + i * 4, y + 27, hem + 2, y + 46, hem, y + 47);
    }
    g.line("g", edge - 10, y + 45, edge, y + 47);
    g.line("g", edge, y + 47, edge + 10, y + 45);
    return;
  }
  const hem = -14 + edge;
  g.poly(
    "x",
    x - 6,
    y + 22,
    x + 1,
    y + 26,
    -4,
    y + 48,
    -9,
    y + 51,
    hem,
    y + 47,
    hem - 4,
    y + 48,
    hem,
    y + 39,
  );
  g.poly(
    "p",
    x - 6,
    y + 23,
    x,
    y + 26,
    -5,
    y + 48,
    -9,
    y + 50,
    hem,
    y + 46,
    hem - 3,
    y + 47,
    hem + 1,
    y + 39,
  );
  g.poly(
    "q",
    x - 6,
    y + 23,
    x - 4,
    y + 28,
    hem + 6,
    y + 46,
    hem + 1,
    y + 44,
    hem - 2,
    y + 45,
  );
  g.poly("r", x - 6, y + 24, hem + 5, y + 42, hem + 1, y + 44);
  g.line("g", hem - 2, y + 45, hem + 1, y + 44);
  g.line("o", hem + 1, y + 44, -10, y + 48);
  g.line("s", hem + 1, y + 43, hem + 4, y + 40);
  g.stamp(hem + 3, y + 43, [".g.", "gGg", ".o."]);
}

function doublet(g, { dx: x, bob: y }) {
  g.poly(
    "x",
    x - 9,
    y + 25,
    x,
    y + 21,
    x + 9,
    y + 25,
    x + 7,
    y + 35,
    10,
    y + 44,
    3,
    y + 46,
    1,
    y + 42,
    -6,
    y + 46,
    -10,
    y + 44,
    x - 7,
    y + 36,
  );
  g.poly(
    "B",
    x - 8,
    y + 25,
    x,
    y + 22,
    x + 8,
    y + 25,
    x + 6,
    y + 35,
    9,
    y + 44,
    4,
    y + 45,
    1,
    y + 41,
    -6,
    y + 45,
    -9,
    y + 44,
    x - 6,
    y + 36,
  );
  g.poly(
    "C",
    x - 4,
    y + 24,
    x + 7,
    y + 25,
    x + 4,
    y + 35,
    7,
    y + 43,
    4,
    y + 43,
    x,
    y + 35,
  );
  g.line("g", x + 1, y + 26, 1, y + 39);
  g.line("a", -6, y + 38, 6, y + 37, 4);
  g.stamp(-1, y + 36, ["gGGGg", "gbbgG", "gooog"]);
  g.line("g", -8, y + 43, -6, y + 44);
  g.line("G", 5, y + 44, 8, y + 43);
  g.stamp(x - 7, y + 21, [
    ".xx........xx.",
    "xlLxxxxxxxxLLx",
    "xnLLLWLLLWWLnx",
    ".xmllLWWLlnmx.",
    "..xmxgGygxmx..",
    "....xgwgo x...",
    ".....xxx......",
  ]);
}

const bowl = [
  "......xxxxxxx.........",
  "....xxcdddddcxx.......",
  "...xcdgGGGGGgdcxx.....",
  "..xcdgfefffffggdcxx...",
  ".xbdefeeeeeeeffggdcx..",
  ".xcdeggeeeeeeeeefffcx.",
  "xbdegeeeeeeeeddddfeex.",
  "xcdeggeeedddbbbaddeex.",
  "xcdegedddddbaaxabddexx",
  "xcdegedaddbaxxxxabdffx",
  "xcdegedaddbaxxxxabdffx",
  "xbcdeedadddbaaxabddexx",
  "xabcdeddddddgbbgddeex.",
  ".xabcdeddddddddddeecx.",
  ".xaabcdggeeeeeeggecx..",
  "..xaabcddeffffeecbx...",
  "...xaabbbccdddcbxx....",
  "....xxaaabbbbbxx......",
  "......xxxxxxxx........",
];

function lute(g, pose) {
  const { dx, bob, angle, direction } = pose;
  const u = Math.cos(angle),
    v = Math.sin(angle);
  const left = dx + (direction === "front" ? -4 : -1),
    top = bob + 36;
  // La caja conserva su diámetro al acortar el clavijero.
  const from = (x, y) => {
    const length = x > 10 ? 10 + (x - 10) * 0.82 : x;
    return [round(left + u * length - v * y), round(top + v * length + u * y)];
  };
  const neck = (c, x1, y1, x2, y2, width) =>
    g.line(c, ...from(x1, y1), ...from(x2, y2), width);
  neck("x", 6, 0, 27, 0, 6);
  neck("b", 6, 0, 27, 0, 4);
  neck("d", 7, -1, 26, -1);
  for (let i = 10; i <= 22; i += 3) neck("a", i, -1, i, 2);
  // Inverse sampling keeps the carved lute outline whole at any angle.
  for (let j = -16; j <= 16; j++)
    for (let i = -16; i <= 16; i++) {
      const color = bowl[round(v * -i + u * j) + 9]?.[round(u * i + v * j) + 8];
      if (color) g.dot(left + i, top + j, color);
    }
  neck("a", -2, -3, -2, 3, 2);
  neck("f", -2, 1, 23, 1);
  neck("H", -2, -1, 23, -1);
  // La luz recorre las cuerdas en el instante del rasgueo.
  if (pose.energy) {
    const glint = round(6 + pose.pick * 1.4);
    neck(pose.energy > 0.6 ? "W" : "G", glint, -1, glint + 4, -1);
    neck(pose.energy > 0.6 ? "y" : "G", glint + 1, 1, glint + 4, 1);
    if (pose.energy > 0.58) neck("H", -5, -7, 0, -8);
  }
  neck("x", 24, -1, 29, 1, 6);
  neck("c", 24, -1, 29, 1, 4);
  neck("e", 24, -2, 28, 0);
  neck("g", 26, 0, 29, 1);
  g.dot(...from(28, 0), "G");
  for (let i = 0; i < 3; i++) {
    for (const sign of [-1, 1]) {
      const [x, y] = from(24 + i * 2, i - 1 + sign * 3);
      g.stamp(x - 1, y - 1, [".x.", "xgx", ".x."]);
    }
  }
}

// Bishops' sleeves drawn behind a pair of leather wrist guards.
function sleeve(g, shoulder, elbow, hand, near) {
  const [sx, sy] = shoulder,
    [ex, ey] = elbow,
    [hx, hy] = hand;
  g.line("x", sx, sy, ex, ey, 9);
  g.line("n", sx, sy, ex, ey, 7);
  g.line("l", sx, sy, ex, ey - 2, 5);
  g.line(near ? "W" : "L", sx - 1, sy, ex - 1, ey - 3, 2);
  g.stamp(sx - 5, sy - 4, [
    "...xxxx....",
    "..xCDDCxx..",
    ".xCDCBBCBx.",
    "xBCBCCABBAx",
    "xBCBCCABBAx",
    "xABABBABBAX",
    "xoggGGggoax",
    ".xAAAxAxxx.",
  ]);
  g.line("x", ex, ey, hx, hy, 6);
  g.line("b", ex, ey, hx, hy, 4);
  g.line("c", ex, ey - 1, hx, hy - 1);
  g.line(
    "d",
    ex,
    ey - 1,
    ex + round((hx - ex) * 0.45),
    round(ey + (hy - ey) * 0.45) - 1,
  );
  g.dot(ex + 1, ey + 1, "g");
  const wx = round(hx + (ex - hx) * 0.33),
    wy = round(hy + (ey - hy) * 0.33);
  g.line("g", wx, wy - 2, wx, wy + 1);
  g.dot(wx, wy - 2, "G");
}
function musician(pose) {
  const g = grid();
  const { direction, dx: x, bob: y, angle, pick } = pose;
  const back = direction === "back",
    lateral = direction === "right";
  leg(g, pose, 1);
  if (!back) cloak(g, pose);
  leg(g, pose, -1);
  doublet(g, pose);
  const neck = [
    round(x + 16 * Math.cos(angle)) - (lateral ? 1 : 4),
    round(y + 36 + 16 * Math.sin(angle)),
  ];
  if (back) {
    lute(g, pose);
    sleeve(g, [x + 7, y + 27], [x + 10, 36 + y], neck, false);
    sleeve(g, [x - 7, y + 27], [x - 10, 36 + y], [x - 7, y + 39], true);
    cloak(g, pose);
    g.line("a", x - 7, y + 25, 9, y + 40, 3);
    g.line("c", x - 7, y + 25, 9, y + 40);
    g.stamp(x - 2, y + 30, [".gGg.", "gbbbg", "gggg."]);
    head(g, pose);
  } else {
    sleeve(g, [x + 7, y + 27], [x + 11, 36 + y], neck, false);
    head(g, pose);
    lute(g, pose);
    g.stamp(neck[0] - 2, neck[1] - 1, [
      ".xxx.x",
      "xkjjxj",
      "xkjjix",
      ".xiihx",
      "..xxx.",
    ]);
    const elbow = [x - 8 - round(pick / 4), y + 34 + round(pick / 3)];
    const hand = [x + (lateral ? 2 : -2) + round(pick * 0.35), y + 34 + pick];
    sleeve(g, [x - 6, y + 27], elbow, hand, true);
    g.stamp(hand[0] - 2, hand[1] - 2, [
      ".xxx..",
      "xikjx.",
      "xijkkx",
      "xhijix",
      ".xxix.",
      "...x..",
    ]);
  }
  return g.data;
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

// Draw the right wrist back, rake across the strings, follow through.
// The strongest beat lifts the fretting hand, leaving both feet grounded.
const strokes = {
  basic: [0, -2, -5, -6, -4, 2, 6, 5, 3, 2, 1, 0],
  special: [0, 2, 4, 3, 0, -5, -7, -3, 5, 6, -3, -5, 4, 3, 1, 0],
  ultimate: [
    0, 2, 3, 4, 1, -4, 2, 4, -5, 2, 4, -6, -9, -10, -7, -2, 7, 9, 7, 4, 3, 2, 1,
    0,
  ],
};
function poseAt(action, index, count) {
  const cycle = (index / count) * Math.PI * 2;
  const moving = action.startsWith("walk");
  const step = moving ? Math.cos(cycle) : 0,
    lift = moving ? Math.sin(cycle) : 0;
  const direction =
    action === "walkUp" ? "back" : action === "walkDown" ? "front" : "right";
  const breathe = Math.sin(cycle);
  const pose = {
    direction,
    step,
    lift,
    walking: moving,
    dx: 0,
    bob: moving ? round(2 * step ** 2) : round(breathe * 0.7),
    flutter: Math.sin(cycle * (moving ? 2 : 1) - 0.8),
    tilt: 0,
    stance: 0,
    blink: action === "idle" && index === 8,
    angle: -0.72 + 0.025 * breathe,
    pick: round(breathe),
  };
  if (strokes[action]) {
    const pick = strokes[action][index];
    const intensity = action === "ultimate" ? 3 : action === "special" ? 2 : 1;
    const swell = Math.sin((index / (count - 1)) * Math.PI) ** 2;
    const swing = pick * swell;
    pose.pick = pick;
    pose.stance = round(swell * intensity);
    pose.bob = round(swell * intensity + swing * 0.33);
    pose.dx = round(swing * 0.47);
    pose.tilt = round(swing * 0.19);
    pose.angle += swing * 0.035 - swell * 0.03;
    pose.energy = (swell * intensity) / 3;
    pose.singing = pick >= 4;
    pose.blink = pick <= -5;
    pose.flutter = -swing * 0.2;
  }
  return pose;
}

const dir = "assets/bardo/generated";
async function portraits(frames, delay) {
  const options = { background: "#00000000", threshold: 1 };
  await sharp(frames[0])
    .trim(options)
    .resize({ height: 320, kernel: "nearest" })
    .png()
    .toFile(dir + "/portrait.png");
  const images = [];
  const width = 236,
    height = 320;
  for (const frame of frames) {
    images.push(
      await sharp(frame)
        .extract({ left: 78, top: 60, width: 100, height: 136 })
        .resize(width, height, { kernel: "nearest" })
        .raw()
        .toBuffer(),
    );
  }
  await sharp(Buffer.concat(images), {
    raw: {
      width,
      height: height * images.length,
      channels: 4,
      pageHeight: height,
    },
  })
    .webp({ lossless: true, loop: 0, delay })
    .toFile(dir + "/idle-portrait.webp");
}

export async function prepareBard() {
  await mkdir(dir, { recursive: true });
  const animations = {};
  for (const [action, [count, duration]] of Object.entries(clips)) {
    const indices = Array.from({ length: count }, (_, i) => i);
    const delays = indices.map(
      (i) =>
        round(((i + 1) * duration) / count) - round((i * duration) / count),
    );
    const frames = [];
    for (const i of indices) {
      const data = musician(poseAt(action, i, count));
      const image = await sharp(data, { raw })
        .resize(256, 256, { kernel: "nearest" })
        .png()
        .toBuffer();
      frames.push(image);
    }
    if (action === "idle") await portraits(frames, delays);
    await sharp({
      create: {
        width: 4096,
        height: 256 * Math.ceil(count / 16),
        channels: 4,
        background: "#00000000",
      },
    })
      .composite(
        frames.map((input, i) => ({
          input,
          left: (i % 16) * 256,
          top: Math.floor(i / 16) * 256,
        })),
      )
      .png()
      .toFile(dir + "/" + action + ".png");
    animations[action] = {
      count,
      delays,
      duration,
      originX: 0.5,
      originY: 0.75,
      scale: 104 / 126,
      source: action + ".png",
      indices,
    };
  }
  await writeFile(
    dir + "/animations.json",
    JSON.stringify(animations, null, 2) + "\n",
  );
}
