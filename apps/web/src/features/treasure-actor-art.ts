import type { ItemView, PlayerView } from "@umbral/protocol";

export type Traveler = PlayerView["classId"];
export type Reward = Pick<ItemView, "slot" | "definitionId" | "gear">;
const colors = {
  k: "#0f0e1c",
  d: "#1f2335",
  s: "#384357",
  b: "#69798a",
  l: "#a2b4c6",
  i: "#dbe9f4",
  w: "#fffdeb",
  n: "#192948",
  t: "#234a7b",
  a: "#4174a7",
  u: "#8bc9e6",
  m: "#6cffe3",
  G: "#1b4d3b",
  L: "#30865a",
  U: "#83cd76",
  T: "#1ea698",
  r: "#471a25",
  v: "#932831",
  f: "#d8563d",
  p: "#462d59",
  j: "#814e86",
  z: "#c689d7",
  c: "#623521",
  o: "#be7541",
  g: "#edab4e",
  h: "#ffdf88",
  e: "#f0ae75",
  y: "#ffdbab",
  q: "#8d4d37",
};
export const ease = (t: number) => {
  t = Math.min(1, Math.max(0, t));
  return t * t * (3 - 2 * t);
};
export function inkFor(
  ctx: CanvasRenderingContext2D,
  moon: boolean,
  item?: Reward,
) {
  const accent =
    item?.gear?.rarity === "legendary"
      ? "#ffb330"
      : item?.gear?.rarity === "epic"
        ? "#db86ff"
        : "#53cdff";
  const palette: Record<string, string> = {
    ...colors,
    A: accent,
    B:
      item?.gear?.rarity === "legendary"
        ? "#ffefa6"
        : item?.gear?.rarity === "epic"
          ? "#f7d3ff"
          : "#b7faff",
    C: moon ? "#203265" : "#703424",
    D: moon ? "#305694" : "#ac4b27",
    E: moon ? "#549bca" : "#d47935",
    F: moon ? "#84ffdf" : "#ffcf54",
  };
  function dot(x: number, y: number, c: string, w = 1, h = 1) {
    ctx.fillStyle = palette[c];
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function stamp(x: number, y: number, pattern: readonly string[]) {
    for (const [row, s] of pattern.entries()) {
      for (let j = 0; j < s.length; ) {
        const c = s[j];
        let end = j + 1;
        while (s[end] === c) end++;
        if (c !== ".") dot(x + j, y + row, c, end - j);
        j = end;
      }
    }
  }
  function line(
    x: number,
    y: number,
    X: number,
    Y: number,
    c: string,
    size = 1,
  ) {
    const n = Math.max(
        1,
        Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y))),
      ),
      pad = size >> 1;
    for (let i = 0; i <= n; i++)
      dot(
        x + ((X - x) * i) / n - pad,
        y + ((Y - y) * i) / n - pad,
        c,
        size,
        size,
      );
  }
  function star(x: number, y: number, c: string, size = 2) {
    dot(x - size + 1, y, c, 2 * size - 1);
    dot(x, y - size, c, 1, 2 * size);
    dot(x, y, "w");
  }
  function layer(x: number, y: number, fn: () => void, mirror = 1, alpha = 1) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(mirror, 1);
    ctx.globalAlpha *= Math.max(0, Math.min(1, alpha));
    fn();
    ctx.restore();
  }
  return { dot, stamp, line, star, layer };
}
export type Ink = ReturnType<typeof inkFor>;

const loot = {
  diadem: [
    ".......kk",
    "......kwwk",
    ".....kzwwzk",
    ".kk.kzgBBgzk.kk",
    "kiikkiBAABikkiik",
    "klwwihBAABhiwwlk",
    "ksiwwihBBhiwwisk",
    ".kjliwhgghwiljk",
    "..kpjggwwggjpk",
    "...kkkzzzzkkk",
    "......kzzk",
    ".......kk",
  ],
  hat: [
    ".kkkk",
    "kmTTTkk",
    ".kmmTTkk",
    "..kTTmk.kvvvkk",
    "....kmkmvfffvrk",
    ".....kggghhgggk",
    ".....kgghBBghgk",
    "..kkkvvvgAAgvvkk",
    ".kvvvfffghhgfvvvk",
    "krrrvvvvvvvvvrvrk",
    ".kkkkkkkkkkkkkkk",
  ],
  hood: [
    "......kkkk",
    "....kkiilukk",
    "...kiluuuaatk",
    "..kiluahhauatk",
    "..kluagBAgaank",
    ".kluaghAAhgaatk",
    ".klagdnkkndgatk",
    ".kugdnkkkkndgtk",
    ".kagnkkkkkkngtk",
    "kuagnkkkkkkngttk",
    "kaatgnkkkkngttnk",
    "kttagggkkgggatnk",
    ".kkkttghhgtkkk",
    "....kkkkkkk",
  ],
  robe: [
    "..kkk......kkk",
    ".kzjjk....kjjzk",
    "kzjpphkkkkhppjzk",
    "kjjjjghzzhgjjjjk",
    "kpjjjphBBhpjjjpk",
    "kggkjpgAAgpjkggk",
    ".kkkjjpggpjjkkk",
    "....khhwwhhk",
    "....kgghhggk",
    "...kzjpggpjjk",
    "...kjjpggpjjk",
    "..kzjjpggppjjk",
    "..kjpppggpppjk",
    ".khhhggggggghhk",
    "..kkkkkkkkkkkk",
  ],
  helmet: [
    "....kkkkkkkk",
    "..kkihhhhgggkk",
    ".kiwlbbgllbbbgk",
    ".kilbblglbbbbsk",
    "kilbbllglbbsbssk",
    "khggghhghhgggggk",
    "kgkkkggBAggkkkgk",
    "klskkkgAggkkkblk",
    "klbskkgfgkkksblk",
    "kibskkgogkkksblk",
    ".klbskgcgkksblk",
    "..kgskgggkksgk",
    "...kk.kkk..kk",
  ],
  crown: [
    ".......kk",
    "..k...kBBk...k",
    "..h...kAAk...h",
    "k.gg...gg...gg.k",
    "h.ghg.ghhg.ghg.h",
    "ggghhghwwhghhggg",
    ".hghhhgBBghhhgh.",
    ".ghghgBAABghghg.",
    "..gggggAAggggg..",
    "..ghhhhhhhhhhg",
    "..gccggAAggccg",
    "...kkkkkkkkkk",
  ],
  chest: [
    ".kkkk......kkkk",
    "khihgkk..kkghihk",
    "kgllghhkkhhgllgk",
    "kgibbbghhgBBblgk",
    "kkglllbggblllgkk",
    "..kgiigBBgiigk",
    "..kbggBAABggbk",
    "..kbsbgAAgbsbk",
    "...kilbggblbk",
    "...kgbillblgk",
    "...ksbggggbsk",
    "..khgggAAgghgk",
    "..kgggghhggggk",
    "...kkkkkkkkkk",
  ],
  boots: [
    ".kkkkkk..kkkkkk",
    ".khhhgk..khhhgk",
    ".kgAAgk..kgAAgk",
    ".kbllsk..kbllsk",
    ".ksbbsk..ksbbsk",
    ".kggggk..kggggk",
    ".kblbsk..kblbsk",
    ".kgilbk..kgilbk",
    "kllbbsk..ksbbllk",
    "khggggk..kgggghk",
    "kccocck..kccocck",
    "kkkkkkk..kkkkkkk",
  ],
  gloves: [
    "..kkkk....kkkk",
    "..khhg....ghhk",
    "..kAAg....gAAk",
    ".kiilbk..kbliik",
    ".klbbsk..ksbblk",
    "kglssbk..kbsslgk",
    "khggggk..kgggghk",
    ".kgbbgk..kgbbgk",
    "..kkkk....kkkk",
  ],
  pants: [
    ".kkkkkkkkkkkk.",
    ".khgggAAggghk.",
    ".kbbblgglbbbk.",
    ".kblbbssbblbk.",
    ".kblbbkkbblbk.",
    ".ksbbskksbbsk.",
    "kglblk..klblgk",
    "kgAAgk..kgAAgk",
    "kssssk..kssssk",
    ".kkkk....kkkk",
  ],
  paladin: [
    ".......kk",
    ".....kkhhkk",
    "...kkhhAAggkk",
    ".kkghgBAABgggkk",
    "khghllgAAgbblhgk",
    "kgilbbghhgbbblgk",
    "kglbghhhhhhgblgk",
    "kgisbbghhgbbslgk",
    "kgllbbghhgbbllgk",
    ".kglssghhgsslgk",
    ".kghlbghhgbbhgk",
    "..kghbbggbbhgk",
    "...kghibbbhgk",
    "....kghllhgk",
    ".....kghhgk",
    ".......kk",
  ],
  warrior: [
    ".............k",
    "............kwk",
    "...........kwik",
    "..........kwilk",
    ".........kwiik",
    "........kwiik",
    "...k...kwiik",
    "..khk.kwiik",
    "..kghkwilk",
    "...kghghk",
    "....khAAhgk",
    "...kgkghhhgk",
    "..kck..kkghk",
    ".kgk.....kk",
    "khk",
    ".k",
  ],
  mage: [
    ".........h..k",
    "........hg.khk",
    ".......kghgABAk",
    ".......kghBAABk",
    "........khgABgk",
    "........kghghk",
    ".......khggkk",
    "......khok",
    ".....kAgk",
    "....khok",
    "...khok",
    "..kgck",
    ".khck",
    "kAgk",
    ".kk",
  ],
  necromancer: [
    ".........kzk",
    ".......kkzmzkk",
    "......kiwjzjwik",
    "......kwiiwiwik",
    "......kikkiikkk",
    "......kilikilik",
    ".......kikikik",
    "......kcgkkk",
    "......kqck",
    ".....kcgk",
    "....kqck",
    "...kcgk",
    "..kqck",
    ".kcgk",
    ".kk",
  ],
  druid: [
    "......k.....kk",
    ".....kUk.A.kLk",
    ".....kLGkBAGUk",
    "......koABAkLk",
    "......kghmLok",
    "......kqoggk",
    "....kUkoock",
    "...kLkhgok",
    "....kggck",
    "...khockGk",
    "..kgck..kk",
    "..kock",
    ".kggk",
    "khck",
    ".kk",
  ],
  bard: [
    "...........kgk",
    "..........kAAhk",
    ".........kghgk",
    "........kgck",
    ".....kkkgck",
    "....kghgok",
    "...kgwwhock",
    "..khhkcchck",
    ".khhgkkghok",
    ".khgghhhgok",
    ".kggqhhgock",
    "..kogqgock",
    "...koccck",
    "....kkkk",
  ],
  archer: [
    "..hggkk",
    "...gghgkk",
    "...k.kghgk",
    "....k..kghk",
    "....k...kggk",
    ".....k...khk",
    ".....k...kAg",
    "......kkghhg",
    "......kkghhg",
    ".....k...kAg",
    ".....k...khk",
    "....k...kggk",
    "....k..kghk",
    "...k.kghgk",
    "...gghgkk",
    "..hggkk",
  ],
  potion: [
    "...gggg...",
    "...kkkk...",
    "...kBBk...",
    "..kBAABk..",
    ".kBwwAAAk.",
    "kBwBAAAAAk",
    "kBAAAAABAk",
    ".kBAAAABk.",
    "..kkkkkk..",
  ],
};
const trims = {
  warrior: { l: "f", b: "v", s: "r" },
  paladin: { l: "h", b: "g", s: "o" },
  druid: { l: "U", b: "L", s: "G" },
  bard: { l: "h", b: "v", s: "p" },
  necromancer: { l: "j", b: "p", s: "d" },
  mage: { l: "z", b: "j", s: "p" },
  archer: { l: "u", b: "a", s: "t" },
};
function prizeArt(hero: Traveler, item: Reward) {
  if (item.slot === "weapon") return loot[hero];
  if (item.slot === "helmet") {
    if (item.definitionId.split("-").includes("crown")) return loot.crown;
    if (hero === "mage") return loot.diadem;
    if (hero === "druid")
      return loot.diadem.map((row) =>
        row.replace(/z/g, "U").replace(/j/g, "L").replace(/p/g, "G"),
      );
    if (hero === "bard") return loot.hat;
    if (hero === "necromancer")
      return loot.hood.map((row) =>
        row
          .replace(/t/g, "p")
          .replace(/a/g, "j")
          .replace(/n/g, "d")
          .replace(/u/g, "z"),
      );
    if (hero === "archer") return loot.hood;
    if (hero === "warrior") return loot.helmet;
  }
  if (item.slot === "chest" && hero === "druid")
    return loot.robe.map((row) =>
      row.replace(/j/g, "L").replace(/p/g, "G").replace(/z/g, "U"),
    );
  if (item.slot === "chest" && hero === "necromancer")
    return loot.robe.map((row) =>
      row.replace(/p/g, "d").replace(/j/g, "p").replace(/z/g, "j"),
    );
  if (item.slot === "chest" && hero === "mage") return loot.robe;
  return loot[item.slot ?? "potion"].map((row) =>
    row.replace(/[lbs]/g, (c) => trims[hero][c as "l" | "b" | "s"]),
  );
}
export function prize(ink: Ink, hero: Traveler, item: Reward) {
  const rows = prizeArt(hero, item);
  ink.stamp(
    -Math.floor(Math.max(...rows.map((r) => r.length)) / 2),
    -Math.floor(rows.length / 2),
    rows,
  );
}
