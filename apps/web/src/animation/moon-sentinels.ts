import { sin, cos, type Ink, type Motion } from "./moon-pixels";

const hood = [
  ".....kkkkkkk",
  "...kkuiiiiiiikk",
  "..kwiillllbbblk",
  ".kiilbbssllbbblk",
  ".kilbbsskkkilbsk",
  "kilbsskkkkkkiilk",
  "klbsskkttkkkkklk",
  "kbsdkktumktumkk",
  "ksdkdkkmtkktakk",
  "kddkdskkkkkkkk",
  "ksbbkdsnmmmnk",
  ".klilkdktakk",
  "..kslihgggk",
  "...kkbcgcsk",
];
export function specter(ink: Ink, m: Motion) {
  const { dot, stamp, line, layer, star } = ink;
  const { time, wave, walk, strike, wind, lift } = m;
  const fade = walk ? 0.28 + 0.72 * Math.abs(cos(time)) : 1;
  for (let i = 0; i < 8; i++) {
    const f = (i / 8 + time / 6.283) % 1;
    layer(
      -11 + sin(i * 7) * 7 - 5 * f,
      8 - 32 * f,
      () => {
        dot(0, 0, "m", 1, 2);
        dot(0, 2, "t");
      },
      1,
      sin(f * 3.14),
    );
  }
  function claw(x: number, y: number, s: number) {
    line(-s * 5, -17, x, y, "k", 6);
    line(-s * 5, -17, x, y, "s", 4);
    line(-s * 5, -19, x, y - 2, "l", 1);
    layer(x, y, () => {
      stamp(-3, -3, [
        ".kkggkk",
        "kbhctumk",
        "klgammuk",
        "ksgtaamk",
        ".kccttk",
        "..kkk",
      ]);
      for (let i = 0; i < 3; i++) {
        const r = 4 + i * 2,
          Y = i * 2 - 3;
        line(2, Y, r, Y - 1, "t", 2);
        line(2, Y, r, Y - 1, "u");
        line(r, Y - 1, r + 1, Y + 2, "m");
      }
    });
  }
  function shroud() {
    claw(9 + wind * 2, -16 - lift * 5 - strike * 6, -1);
    for (let i = 0; i < 23; i++) {
      const x =
        -i * i * 0.021 +
        sin(time + i * 0.26) * i * 0.19 -
        (walk ? i * 0.32 : 0);
      const w = Math.round(10 - i * 0.42 + sin(time + i * 0.6));
      const y = i - 12;
      dot(x - w, y, "n", 2 * w + 1);
      dot(x - w + 1, y, i > 14 ? "m" : "a", Math.max(1, w));
      dot(x - w + 1, y, "u");
      dot(x, y, i > 10 ? "a" : "t", Math.max(1, w - 1));
      if (i % 5 === 0) dot(x + w + 2, y, "m", 1, 2);
    }
    for (let i = 0; i < 7; i++) {
      const x = i * 3 - 10,
        len = 10 + cos(i * 7 + time) * 3;
      line(x, -17, x - 2, -17 + len, "k", 4);
      line(x, -17, x - 2, -17 + len, i % 2 ? "b" : "s", 2);
      dot(x - 2, -17 + len, "i");
    }
    stamp(-10, -22, [
      "..kkkssssssssskkk",
      "kkillllbblllbblllk",
      "kilbbgsbbsbsggbsbk",
      "klbbschggggghcsdsk",
      "ksbsssrcghgcrssdk",
      ".kddsskhumhkdddk",
      "..kkdskgmagksdk",
      "....ksdkcgkdsk",
      ".....ksdkhksk",
      ".......kkgkk",
      ".........k",
    ]);
    stamp(-6 + strike * 2, -32 + wind, hood);
    star(3, -16, "m", 1 + Math.max(0, Math.round(wave)));
    claw(
      -7 - 4 * wind + 20 * strike,
      -10 - 10 * wind - 6 * strike - 10 * lift,
      1,
    );
  }
  if (walk) layer(-8, 2, shroud, 1, (1 - fade) * 0.35);
  layer(0, 0, shroud, 1, fade);
}

const shard = [
  "...uk",
  "..umak",
  "..wmtnk",
  ".iuatnk",
  ".umatnk",
  "kitattk",
  "kltatnk",
  "kbntnnk",
  ".ksnsk",
  "..kkk",
];
const fist = [
  "..kkkkkkkk",
  ".kgghhhggck",
  "ksbggamagsk",
  "klbbghmhgsk",
  "kbsbsbgssdk",
  "kskkkkkkkkk",
  "khlblblblbk",
  "kgbsbsbsbsk",
  "kcdkdkdkdkk",
  ".kkk.k.k.k",
];
export function guardian(ink: Ink, m: Motion) {
  const { stamp, line, layer, dot, star } = ink;
  const { step, strike, wind, lift, wave } = m;
  for (const s of [-1, 1]) {
    const x = 6 * s + step * s * 4 - strike * 6 + wind * 3,
      y = 12 - Math.max(0, step * s * 4);
    line(s * 4, -4, x, y - 4, "k", 9);
    line(s * 4, -4, x, y - 4, "s", 7);
    line(s * 4 - 2, -4, x - 2, y - 4, "b", 2);
    line(s * 4 + 2, -4, x + 2, y - 4, "d", 2);
    stamp(x - 3, y - 13, [".kggggk", "klbmmblk", "kblgglbk", ".kssssdk"]);
    stamp(x - 4, y - 9, [
      ".kkkkkkk",
      "klilbbssk",
      "kbbgmgbsk",
      "ksbgggssk",
      ".kssssdk",
      ".kggggggk",
      "klbbbbbbsk",
      "ksssdsssdk",
      "kdddkdddkdk",
      "kkkkkkkkkkk",
    ]);
  }
  function arm(x: number, y: number, s: number) {
    line(9 * s, -15, x, y, "k", 8);
    line(9 * s, -15, x, y, "b", 5);
    line(9 * s, -17, x, y - 2, "l");
    line(9 * s, -13, x, y + 2, "s", 2);
    for (const t of [0.32, 0.65]) {
      const X = 9 * s + (x - 9 * s) * t,
        Y = -15 + (y + 15) * t;
      line(X - 1, Y - 2, X + 1, Y + 2, "d", 2);
      line(X, Y - 2, X + 2, Y + 1, "g");
      dot(X, Y - 2, "h");
    }
    stamp(x - 5, y - 4, fist);
  }
  arm(13 + 7 * strike - step * 2, -9 - 9 * lift - 6 * wind + wave, 1);
  for (let i = 0; i < 5; i++)
    stamp(i * 5 - 13, -29 - Math.abs(2 - i) + wave, shard);
  stamp(-11, -21, [
    "...kkkkkkkkkkkkkkkkk",
    ".kkibbbbbbbggbbbbblkk",
    "kiilllbbbgghhggbbbblsk",
    "klbbsssghhuuuhhgsbbssk",
    "kbsssgghuumamuhhggsssk",
    ".ksbgggumauuumagggssk",
    ".kssbbghuaumauhgsssdk",
    "..kssbbghumauhgbsddk",
    "..kggssbghuuhgbsdggk",
    "...kbggbsghhgssggsk",
    "...ksbbggsggsggbsdk",
    "....kssbbggggbbssk",
    "....kgssbbssbbssgk",
    "....kchgghhhhgghck",
    "....kssskghgksssdk",
    ".....kssdkckdssdk",
    "......kkkkskkkkk",
  ]);
  stamp(-4 + strike, -31 + wind * 2, [
    "...kkkkkkk",
    "..klilllbbk",
    ".klbbbghgbsk",
    "kibbsghmhgsk",
    "klggggghggggk",
    "ksskkkkkkkkk",
    "kbsktuummuumk",
    "kssskkkkkkkk",
    ".kssbsgbgsk",
    "..kdsbsgssk",
    "....kkkkkk",
  ]);
  layer(-12 - wind * 2 + strike * 3, -19 - wind * 2, () => {
    stamp(-4, -10, shard);
    stamp(-6, -4, [
      "....kkkkkk",
      "..kkuiiillkk",
      ".kiillbbbblbk",
      "kilbbammbbbsk",
      "klbbamummbbsk",
      "kbbbmuuamsssk",
      "kgssbaamssggk",
      ".khggssgggck",
      "..kccggccck",
      "....kkkkkk",
    ]);
  });
  arm(
    -12 - 4 * wind + 29 * strike + step * 3,
    -5 - 9 * wind - 8 * strike - 12 * lift - wave,
    -1,
  );
  star(-13, -26, "u", wave > 0.25 ? 2 : 1);
  if (strike < 0.25) star(3, -16, "u", wave > 0.5 ? 3 : 1);
}
