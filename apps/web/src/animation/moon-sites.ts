import type { MoonSiteKind } from "@umbral/content";
import { pixels, type Ink } from "./moon-pixels";

export type MoonSiteState = "ready" | "used" | "pending";

function shadow({ layer, dot }: Ink, y: number, width: number) {
  layer(
    0,
    y,
    () => {
      dot(-width, -1, "k", 2 * width, 4);
      dot(-width + 3, -2, "k", 2 * width - 6, 6);
      dot(-width + 6, -3, "k", 2 * width - 12, 8);
    },
    1,
    0.62,
  );
}

function treasure(ink: Ink, state: MoonSiteState) {
  const { stamp, layer, star, dot } = ink;
  shadow(ink, 8, 15);
  if (state === "ready") {
    stamp(-13, -10, [
      "...kkkkkkkkkkkkkkkkkkkk...",
      "..kghhhggghhhhhggghhhhgk..",
      ".khcghgllliiiillllghgchgk.",
      ".kgighgbbbllllbbbbghglcgk.",
      "khllghgsbbbgghbbbsghglbbgk",
      "kglbhggsbbgmmugbbsgggbbsgk",
      "kgssgggsbghmuahgbsgcgssdgk",
      "khggghggghgmagghggghgggghk",
      "kcccccgggghgghgggggcccccck",
    ]);
    star(-8, -8, "h", 2);
    star(9, -12, "u", 2);
  } else {
    stamp(-13, -12, [
      "...kkkkkkkkkkkkkkkkkkkk...",
      "..kbbbbbbbbbbbbbbbbbbbbk..",
      ".kgccccccccccccccccccccgk.",
      ".kcddssssssssssssssssddck.",
      ".kcdkkkkkkkkkkkkkkkkkkdck.",
      ".kcdkkkkkkkkkkkkkkkkkkdck.",
      ".kcdkkkkkkkkkkkkkkkkkkdck.",
      ".kggccccccccccccccccccggk.",
      "kkddddddddddddddddddddddkk",
      "kckkkkkkkkkkkkkkkkkkkkkkck",
      "kckkkkkkkkkkkkkkkkkkkkkkck",
    ]);
    if (state === "pending") {
      stamp(-9, -8, [
        "........uu........",
        ".......uwum.......",
        "......uumuma......",
        "......mumatn..hh..",
        "..hh...matn..gggh.",
        ".ggghhh.at.hhgghhg",
        "hgcgggghhhgggcgggc",
      ]);
      star(0, -12, "u", 3);
      star(7, -6, "h", 2);
    }
  }
  stamp(-13, -1, [
    "khgggggggggggggggggggggggk",
    "kcccgccssbbbbbbsbssccgccck",
    "kglbgcgssddddddddssgcgblgk",
    "kgbsgcgssbbbbbbbbssgcgsbgk",
    "kgsdgcgssddddddddssgcgdsgk",
    "khgbgcgssbbbbbbbbssgcgbghk",
    "kggggggggggggggggggggggggk",
    ".kcccccccccccccccccccccck.",
    ".kddgckkkkkkkkkkkkkkcgddk.",
    "..kkkk..............kkkk..",
  ]);
  if (state === "ready")
    stamp(-4, -3, [
      "..ghhhg.",
      "..hgghg.",
      ".hgkkcgc",
      ".gckkkgc",
      ".ggckcgc",
      "..cgggc.",
      "...ccc..",
    ]);
  else
    layer(0, 0, () => {
      dot(-2, 0, "k", 4, 3);
      dot(-1, 1, "g", 2);
    });
}

function blossom(ink: Ink, used: boolean) {
  const { stamp, star, layer } = ink;
  shadow(ink, 7, 13);
  for (const side of [-1, 1])
    layer(
      0,
      0,
      () => {
        stamp(0, 2, [
          "...........kkk",
          "........kkkmnk",
          "....kkkkmattnk",
          "..kkmmmaattnk",
          ".kmmtaaatnnk",
          "kamnmmattnk",
          "kttaaatnnk",
          "knnnnnnkk",
          "kkkkkkk",
        ]);
        if (!used)
          stamp(0, -9, [
            "......k",
            ".....kzk",
            "....kzjk...kk",
            "...kzjjk..kjk",
            "..kzjjfkkkjfk",
            ".kjjffpkjjffk",
            "kfjffpfjjfpk",
            "kffppfjjfppk",
            "kfppfjjffpkkk",
            "kppfjjffffjjzk",
            "kpfjjfjjjffpk",
            "kpfjffpppppk",
            "kffpppvkkkk",
            "kkkkkkk",
          ]);
      },
      side,
    );
  if (used) {
    stamp(-3, 3, ["..aaa.", ".atntt", "..nnn."]);
    return;
  }
  stamp(-4, -11, [
    "...kk",
    "..kzzk",
    ".kzwzjk",
    ".kzzjjk",
    "kzzjjffk",
    "kzjjffpk",
    "kjjffppk",
    "kffhhhpk",
    ".khwwhk",
    ".khgghk",
    "..kggk",
    "..kjfk",
    "...kk",
  ]);
  star(0, -3, "h", 3);
  star(-10, -10, "j", 2);
  star(10, -5, "z", 1);
}

function altar(ink: Ink, used: boolean) {
  const { stamp, layer, star, dot } = ink;
  shadow(ink, 10, 15);
  for (const side of [-1, 1])
    layer(
      0,
      0,
      () => {
        stamp(0, -2, [
          "kkkkkkkkkkk",
          "iiilllllllbk",
          "llbbblllbbsk",
          "ggggggggggck",
          "bbbbbsbgsk",
          "ssbbsdbgsk",
          "sdssdlbgsk",
          "sddssbbgsk",
          "bbbbblbbblk",
          "lllllllbbbbk",
          "ggggggggggggk",
          "bbbbbblbbbbbsk",
          "sssssssbsssssk",
          "dddddddddddddk",
          "kkkkkkkkkkkkkk",
        ]);
        if (!used)
          stamp(4, -11, [
            ".........k",
            "........khk",
            ".......khgk",
            "......khgk",
            "....kkhgck",
            "..kkghgck",
            "kghhggck",
            "kggccck",
            ".kkkkk",
          ]);
      },
      side,
    );
  if (used) {
    dot(-2, 1, "d", 4, 6);
    dot(-1, 2, "s", 2, 4);
    return;
  }
  stamp(-6, -15, [
    "....kkkk",
    "...kmuumk",
    "...kmwwak",
    "...kmwwak",
    ".kkkmwwakkk",
    "kmmmwwwmmmuk",
    "kuwwwwwwwwmk",
    "kmuuwwwuuumk",
    ".kkkmwwakkk",
    "...kmwwak",
    "...kmwwak",
    "....kmmk",
    ".....kk",
  ]);
  stamp(-3, 0, ["..gg", ".ghhg", "ghuumg", "gummag", ".gmag", "..gg"]);
  star(-10, -13, "h", 2);
  star(10, -9, "u", 2);
}

// La fuente y el obelisco son parte del fondo. La runa se apoya en su base.
function rune(ink: Ink, well: boolean, used: boolean) {
  const { stamp, star, layer, dot, line } = ink;
  const accent = used ? "l" : well ? "m" : "h";
  layer(
    0,
    well ? 0 : 8,
    () => {
      for (const side of [-1, 1])
        layer(
          0,
          0,
          () => {
            line(5, 0, 13, 0, "k", 3);
            line(6, 0, 13, 0, accent);
            dot(9, -1, "k", 3, 3);
            dot(10, 0, accent);
            if (!used) star(13, 0, accent, 2);
          },
          side,
        );
      if (used) {
        stamp(-4, -3, [
          ".......kk",
          "......kik",
          "kk...kik",
          "kik.kik",
          ".kikik",
          "..kik",
          "...k",
        ]);
      } else if (well) {
        stamp(-6, -9, [
          ".....kk",
          "....kmuk",
          "....kuuk",
          "...kumumk",
          "...kuummk",
          "..kuummmak",
          ".kuummmaank",
          ".kummmaaatk",
          "kummmaaaattk",
          "kuwmmmaanttk",
          "kuwwmaantttk",
          ".kummaanttk",
          ".kmuaannttk",
          "..kmmmaank",
          "...kmmmkk",
          "....kkkk",
        ]);
      } else {
        stamp(-6, -7, [
          ".....kk",
          "....khgk",
          "...khggck",
          "..khgkkgck",
          ".khgkmmkgck",
          "khgkmuumkgck",
          "kgckuwumkgck",
          ".kgkmuumkgk",
          "..kgkmmkgk",
          "...kgkkgk",
          "....kggk",
          ".....kk",
        ]);
      }
    },
    1,
    used ? 0.7 : 1,
  );
}

export function drawMoonSite(
  ctx: CanvasRenderingContext2D,
  kind: MoonSiteKind,
  state: MoonSiteState = "ready",
): void {
  ctx.save();
  ctx.scale(2, 2);
  const ink = pixels(ctx);
  if (kind === "chest") treasure(ink, state);
  else if (kind === "lotus") blossom(ink, state === "used");
  else if (kind === "reviver") altar(ink, state === "used");
  else rune(ink, kind === "fountain", state === "used");
  ctx.restore();
}
