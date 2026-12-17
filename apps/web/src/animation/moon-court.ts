import { sin, cos, round, type Ink, type Motion } from "./moon-pixels";

function tresses({ dot }: Ink, m: Motion, royal: boolean) {
  for (let i = 0; i < 6; i++) {
    let y = -24;
    const length = (royal ? 26 : 20) + 5 * sin(i * 4.25);
    for (let j = 0; j < length; j++) {
      const X =
        i * 2 -
        7 +
        sin(j * 0.39 + i * 0.6 - m.time) * j * 0.16 -
        j * (m.strike * 0.38 + (m.walk ? 0.38 : 0.16));
      dot(X - 1, y, royal ? "b" : "p", 3);
      dot(X + 1, y, royal ? "s" : "v");
      dot(X - 1, y, royal ? (j % 7 < 3 ? "i" : "l") : j % 7 < 3 ? "j" : "f");
      y++;
    }
  }
}

function singer({ line, dot, stamp }: Ink, m: Motion, queen: boolean) {
  const { strike, wind, lift, wave } = m;
  const y = -29 - wind + strike;
  function arm(s: number) {
    const x = s * (10 + wind * 2) + strike * (s === 1 ? 6 : 11),
      Y =
        -10 -
        10 * wind -
        (s === 1 ? 6 : -3) * strike -
        (s === 1 ? 9 : 3) * lift;
    const elbow = s * 8 + strike * 3;
    line(3 * s, -16, elbow, -10, "k", 4);
    line(elbow, -10, x, Y, "k", 4);
    line(3 * s, -16, elbow, -10, queen ? "b" : "a", 2);
    line(elbow, -10, x, Y, queen ? "i" : "u", 2);
    dot(elbow - 2, -11, "g", 4, 2);
    dot(elbow, -11, "h");
    dot(x - 2, Y - 1, "g", 4);
    dot(x - 1, Y - 3, queen ? "e" : "u", 2, 2);
    dot(x + 1, Y - 4, "w");
  }
  arm(1);
  dot(-1, -20, queen ? "e" : "u", 3, 5);
  stamp(
    -5,
    -18,
    queen
      ? [
          "...kkkkkk",
          "..kigegigk",
          ".kbggehggbk",
          "ksbbggmggbk",
          "ksdbbghgbsk",
          ".ksbbggbsk",
          "..kdlggldk",
          "..ksbgbsdk",
          "..kslgllsk",
          "..kggmhggk",
          "...kkggkk",
        ]
      : [
          "...kkkkk",
          "..kuamumk",
          ".kmgghggmk",
          "kamfjjfjfmk",
          "ktafpjjpfak",
          ".kttghgtak",
          "..kntgntk",
          "..ktmaatk",
          "..kgghggk",
          "..knagtak",
        ],
  );
  stamp(
    -5,
    y,
    queen
      ? [
          "...kkkkkkk",
          "..kiiiiillk",
          ".kilblgllibk",
          "kilbgghhgbbk",
          "klsggegeeglk",
          "kibekkeeekk",
          "klboimeeemk",
          "klboeoeoeek",
          "klibeerrek",
          "klligeeegk",
          ".klbkghgk",
          "..kk.kgk",
        ]
      : [
          "...kkkkkkk",
          "..kjjjjffpk",
          ".kjffjppffpk",
          "kfjpppmppfpk",
          "kjpppuuummpk",
          "kfpmtknmmknk",
          "kfpauwmammwk",
          "kpftmmummmk",
          "kpgftmnnmk",
          "kpfjgamugk",
          ".kpfkgugk",
          "..kk.kgk",
        ],
  );
  for (const s of [-1, 1]) {
    const x = 6 * s;
    line(x, y + 4, 10 * s, y + 1, "k", 3);
    line(x, y + 4, 10 * s, y + 1, queen ? "h" : "m");
    line(x, y + 6, 9 * s, y + 4, queen ? "g" : "a");
    dot(x, y + 7, "g");
    dot(x, y + 8, queen ? "j" : "h", 1, 2);
  }
  if (!queen) {
    for (let i = 0; i < 3; i++) {
      const x = i * 4 - 3;
      line(x, y + 2, x - 2, y - 3 + i, "g");
      dot(x - 2, y - 3 + i, "h", 2);
      dot(x - 1, y - 1 + i, "m");
    }
  }
  if (wind > 0.7 || strike > 0.6) dot(3, y + 8, "k", 2, 2);
  arm(-1);
  if (wave > 0.3) dot(-3, y + 2, "w");
}
export function siren(ink: Ink, m: Motion) {
  const { line, stamp, dot, layer, star } = ink;
  const { time, wind, wave } = m;
  tresses(ink, m, false);
  let x = 0;
  for (let i = 0; i < 19; i++) {
    x = sin(i * 0.29 - time) * i * 0.19 - i * i * 0.037;
    const width = round(6 - i * 0.26),
      y = i - 9;
    dot(x - width, y, "k", 2 * width + 1);
    dot(x - width + 1, y, "t", 2 * width - 1);
    dot(x, y, "a", width);
    for (let j = 1; j < 2 * width - 1; j += 3)
      dot(x - width + j + (i % 2), y, i % 4 ? "m" : "u");
  }
  layer(x, 9, () => {
    for (let i = 0; i < 2; i++) {
      const X = -7 + i * 3,
        Y = -6 - i * 4 + wave * 2;
      line(0, 0, X, Y, "k", 3);
      line(0, 0, X, Y, "f", 2);
      line(0, 0, X + 1, Y + 4, "j");
      line(-2, -2, X + 1, Y, "z");
    }
  });
  stamp(-8, -10, [
    "k...kkkkkkkk..k",
    "kmkkgjghghjgkkm",
    "kuummggugggmmuk",
    ".kammagmgammmk",
    "..ktaakgkaatk",
    "...knk.k.knk",
  ]);
  singer(ink, m, false);
  for (let i = 0; i < 5; i++) {
    const f = (i * 0.2 + time / 6.283) % 1;
    layer(
      11 + 4 * sin(i * 2 + f * 6),
      6 - f * 26,
      () => {
        stamp(0, 0, [".u.", "m.t", ".a."]);
      },
      1,
      sin(f * 3.14) * 0.8,
    );
  }
  star(-6, -21, "j", wind > 0.4 ? 2 : 1);
}

const plume = [
  "...k",
  "..kik",
  "..kilk",
  ".kllbk",
  ".kilbbk",
  "klllbsk",
  "kibbssk",
  "klbssdk",
  "kbssdk",
  "kssdk",
  "ksdk",
  "kk",
];
export function selene(ink: Ink, m: Motion) {
  const { stamp, layer, line, dot, star } = ink;
  const { time, wind, strike, wave, phase } = m;
  for (const s of [-1, 1])
    layer(
      0,
      0,
      () => {
        const flap = wave * 3 - wind * 6 + strike * 3;
        for (let i = 0; i < 8; i++) {
          const x = 8 + i * 2 + strike * i * 0.85,
            y = -12 - i * 1.9 + (flap * i) / 7;
          line(3, -14, x, y, "d", 6);
          layer(x, y, () => {
            for (let j = 0; j < 12; j++) {
              const lean = j * (0.2 + i * 0.06);
              stamp(lean, j, [plume[j]]);
            }
          });
        }
        line(3, -14, 14, -24 + flap, "s", 5);
        line(14, -24 + flap, 23 + strike * 6, -26 + flap, "l", 3);
        line(14, -26 + flap, 23 + strike * 6, -27 + flap, "i");
        stamp(11, -28 + flap, [
          "..ggg",
          ".ghmhg",
          "ghumuhg",
          ".ghmhg",
          "..ggg",
          "...g",
        ]);
        star(23 + strike * 6, -26 + flap, "h", 2);
      },
      s,
    );
  tresses(ink, m, true);
  for (let i = 0; i < 19; i++) {
    const w = round(4 + i * 0.52),
      x = sin(time + i * 0.32) * i * 0.12,
      y = i - 9;
    dot(x - w, y, "k", 2 * w + 1);
    dot(x - w + 1, y, "s", 2 * w - 1);
    dot(x - w + 2, y, "b", 2);
    dot(x - w + 1, y, "l");
    for (const s of [-1, 1]) {
      dot(x + s * w * 0.66, y, "d", 2);
      dot(x + s * w * 0.34, y, i > 15 ? "h" : "g");
      dot(x + s * (w - 1), y, i % 3 ? "c" : "h");
    }
    dot(x, y, i % 6 === 2 ? "w" : "m");
  }
  stamp(-6, 3, [
    "g....ghg....g",
    ".gg.ghmhg.gg.",
    "...ghmumhg...",
    "....ghmhg....",
    ".....ghg.....",
    "......g......",
  ]);
  singer(ink, m, true);
  layer(-6, -42 - wind + strike, () => {
    stamp(0, 0, [
      ".h.........h",
      ".g.........g",
      ".hg.......gh",
      ".hgc.....cgh",
      "..hhggggghh",
      "...ghhhhhg",
      "....cgggc",
      "..g...h...g",
      "..hg.ghg.gh",
      "..ghghmhghg",
      "...ghumuhg",
      "....ghmhg",
      ".....ghg",
      "......g",
    ]);
    const gem = phase === 1 ? "m" : phase === 2 ? "j" : "g";
    dot(5, 1, gem, 3, 3);
    dot(6, 0, gem);
    dot(6, 4, gem);
    dot(6, 2, "w");
    if (phase !== 2) dot(phase === 1 ? 7 : 5, 1, "d", 1, 3);
  });
  for (let i = 0; i < 5; i++) {
    const a = time + i * 1.256;
    star(cos(a) * 19, 6 + sin(a) * 4, "h", i === 1 ? 2 : 1);
  }
}

export function willow(ink: Ink, m: Motion) {
  const { line, dot, stamp, layer, star } = ink;
  const { wave, step, strike, lift, wind, time } = m;
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? -1 : 1,
      x = s * (6 + i * 1.65) + step * s * 3 - strike * 4;
    const y = round(10 - (i % 3) * 2 - Math.max(0, s * step * 3));
    line(0, -6, x * 0.6, y - 2, "k", 6);
    line(x * 0.6, y - 2, x, y - 1, "k", 4);
    line(0, -6, x * 0.6, y - 2, "r", 4);
    line(x * 0.6, y - 2, x, y - 1, "c", 2);
    line(x * 0.6, y - 3, x, y - 2, "g");
    dot(x, y - 1, "m");
  }
  for (const s of [-1, 1]) {
    const x = (17 + wind * 3) * s + strike * 7,
      y = -8 + wave * 2 - 9 * wind + 7 * strike - 10 * lift;
    line(s * 4, -11, s * 10, -8, "k", 6);
    line(s * 10, -8, x, y, "k", 5);
    line(s * 4, -11, s * 10, -8, "c", 3);
    line(s * 10, -8, x, y, "r", 3);
    line(s * 10, -9, x, y - 1, "c");
    for (let i = 0; i < 3; i++) {
      const X = x + (i - 1) * 4,
        Y = y - 5 + (i % 2) * 2 + strike * 11;
      line(x, y, X, Y, "k", 3);
      line(x, y, X, Y, "c");
      dot(X, Y, "h");
      dot(X + 1, Y - 1, "m");
    }
  }
  stamp(-8, -23, [
    "...kkk..kkk...kk",
    "..kcrkkkrrckkkck",
    "..kgcrrcrrgcrcck",
    "k..kccgcsrcgcgk.k",
    "krkkccgcdrcggckrk",
    ".kccgrrckccrrcck",
    ".kgrrcckrcrrcgck",
    "..kgcrcrkrcgcrk",
    "..kcrrrcrccrrck",
    "..kcrkkrrrkkkrk",
    "..kgkumkkkumukck",
    "..kcrtamkmmtkrk",
    "..kcrrkacatkrck",
    "..kccgrkckrccgk",
    "..kgckkkkkkkck",
    "..kcrkmmtmmkrck",
    "..kccrkkmkkcrgk",
    "..kcgccrkrccrgk",
    "..kcrcgrrrcgcck",
    ".kcccrcgmgcrccrk",
    ".kgcrcgumugcrcgk",
    "kccrccgmmmgccrcck",
    "kgrcgccgggccgrcck",
    "kcccrgrcccrcccgck",
    "kcrrcccgcccrrccck",
    "kkk..kkckkk..kkk",
  ]);
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 4,
      y = -25 + Math.abs(i - 3) * 2 + wave - 2 * wind;
    layer(x, y, () => {
      for (let j = 0; j < 4; j++) {
        const length = round(2 + Math.abs(i - 3) * 3 + sin(i + j * 2) * 2);
        for (let k = 0; k < length; k++) {
          const X =
            j * 2 - 3 + sin(time + k * 0.28 + i) * k * 0.16 - strike * k * 0.28;
          dot(X, k, "v", 2);
          dot(X, k, k % 4 === 1 ? "j" : "f");
          if (k === length - 1) dot(X, k + 1, "z");
        }
      }
      stamp(-6, -7, [
        "....kkkkk",
        "..kkjzjjfkk",
        ".kjjfjffjjfk",
        "kjffjjffpfjfk",
        "kfjjffppffppk",
        "kffppffpfpvvk",
        ".kpvfpvvpfvk",
        "..kvv.vv.vk",
      ]);
    });
  }
  star(0, -3, "m", wind > 0.5 ? 3 : 1);
}
