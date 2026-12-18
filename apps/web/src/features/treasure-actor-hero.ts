import type { Ink, Traveler } from "./treasure-actor-art";

const faces = {
  paladin: [
    "......kkkkkk",
    "....kkihhgggkk",
    "..kkiilghgbblbkk",
    ".kiwllbghgbbbbssk",
    ".kilibbghgbbbbsbk",
    ".kgghhhghghhhgggk",
    ".khgggghwhggggggk",
    ".klskkkghgkkkksbk",
    ".klkmuukgkuumkbbk",
    ".kllskkgggkksbbsk",
    ".kilbskgggksbbssk",
    "..klbskghgksbbsk",
    "..kllbkgggkbsssk",
    "...kgllggglbsgk",
    "....kkgghgggkk",
    "......kkkkkk",
  ],
  warrior: [
    ".....kk...kk...k",
    "..k.kockkkockkkck",
    "..kkqoqqcoooqccck",
    ".kcqooqqooqqcqck",
    "kcqggocoqqqocccckk",
    ".kqoocooqqcqqccck",
    ".kccqccqqceccqcck",
    "kcqceecceeyyeccck",
    ".kckkkeeeyeekkkck",
    "kecywtkyyyktwycqqk",
    "kqcewakyyewawycck",
    ".kceyyyeeeyyyeck",
    "..kqeyyeyyyyekk",
    "...keeeykkyyek",
    "....kqeeeyyqk",
    ".....kkkkkkk",
  ],
  archer: [
    "......kkkkkk",
    "....kkiiiillkk",
    "...kiwwwllliilk",
    "..kiwwilliiillbk",
    ".kiwiilbliiiillbk",
    ".kwiilbggbliiiilk",
    ".kiilghuughbiiilk",
    "kilbgeehheegbilblk",
    "kibekkeeyyeekkblbk",
    "kilkwukyeykuwkilibk",
    "kilkwakyeykawkilibk",
    "kilqeyyyyyyyeqillk",
    "kibeeyyeeyyyeeillk",
    "klilqeyyvvyyqliblk",
    ".kllbkqeeeeqklilbk",
    ".kbllbkkkkkkblilbk",
    "..killbk...kbilbk",
    "...kbilk..kbilbk",
    "...kblk...klbk",
  ],
  mage: [
    "....kkkkk",
    "...kzjjjpkk",
    ".kkjjpppjjpkk",
    ".kzjpkkpjjjppk",
    "kzppk.kjzjjppk",
    "kgkk.kzjjjjpppk",
    ".h..kzjjjjppppk",
    "....kggghhggggk",
    "..kkjooghAgooopkk",
    "kkzzjjjghhgjjjjppkk",
    "kjjjjpppppppppppppk",
    ".kkklwwileliwwlkkk",
    "..kblbkueeuklblk",
    "..kilieeqqeeilik",
    "..kllwwwiiwwwllk",
    "..killlbkkbllilk",
    "...kliwwiiwiilk",
    "....klwwiiwllk",
    ".....kiwiillbk",
    "......klilbk",
    ".......klbk",
    "........kk",
  ],
};
const mail = {
  paladin: [
    "kiwllgggghhgggglbbsk",
    "kgggiillghhgllligggk",
    ".kllgiiighhgiiigblk",
    ".kllbgghhwwhhggblsk",
    "..kbbllgguugglbbsk",
    "...kssllghhgllbsk",
    "...kgssbbggbbssgk",
    "...klggggggggggbk",
  ],
  warrior: [
    "krvffffvvfffvvvrrvrk",
    "kvrrvvvffffvvvrvrrrk",
    ".kvffvrvvvvvvrrvrvk",
    ".kibrvvrrrrrvvrbbsk",
    "..kllbrvvvvrbblbsk",
    "..kgbblrvvrllbbggk",
    "...kggbbrvbblgggk",
    "...ksbgggggggbssk",
  ],
  archer: [
    "kttuuattggggttaauatk",
    "ktaatuugghhgguuatatk",
    ".kttuugguwwugguuttk",
    ".knnagocguugcooank",
    "..knnccocggcoqcnnk",
    "...knooqggggcoonk",
    "...kcoqggccggqqck",
    "...kccgccqqccgqck",
  ],
  mage: [
    "kpzzzjjjjppjjjjzzjpk",
    "kpjjgpppgghgpppgpppk",
    ".kppjgppghhgpgjpppk",
    ".kpjjjgpgzzgpgjjppk",
    "..kpjjpgghhggpjppk",
    "..kpjjpgghhggpjppk",
    "...kpjjgppppgjppk",
    "...kpjjgppppgjppk",
  ],
};
export function heroPose(
  ink: Ink,
  id: Traveler,
  shoulder: number,
  bend: number,
  reach: number,
  blink: boolean,
) {
  const { stamp, line, layer, dot } = ink;
  const archer = id === "archer",
    mage = id === "mage",
    warrior = id === "warrior";
  const cloak = warrior ? "v" : mage ? "p" : "n",
    fold = warrior ? "f" : mage ? "j" : "t";
  const top = shoulder - (mage ? 18 : 15) + Math.round(bend * 2);
  for (const side of [-1, 1]) {
    layer(
      0,
      0,
      () => {
        for (let y = shoulder; y <= 55; y++) {
          const w = Math.round(11 + (y - shoulder) * 0.3);
          dot(0, y, "k", w + 1);
          dot(0, y, cloak, w);
          dot(w - 3, y, fold, 2);
          dot(w - 6, y, "d");
        }
        line(7, 44, 14, 55, "k", 8);
        line(7, 44, 14, 55, "d", 6);
        stamp(11, 51, [
          "..kkkkk",
          ".kghhggk",
          ".kbbbssk",
          ".klllbbsk",
          ".kggggggk",
          "kllbbbbbsk",
          "kiilllbbssk",
          "kgggggggggk",
          "kkkkkkkkkkk",
        ]);
      },
      side,
    );
  }
  if (archer) {
    for (let i = 0; i < 3; i++) {
      line(-8, shoulder + 4, -14 - i * 2, shoulder - 9 + i * 2, "o", 2);
      stamp(-16 - i * 2, shoulder - 12 + i * 2, [
        "kkk",
        "kiuk",
        "kauk",
        ".ktuk",
        "..kkk",
      ]);
    }
  }
  if (warrior)
    stamp(-20, shoulder - 4, [
      "kffvvkk",
      "kvffffvvkk",
      ".krvvfffvvkk",
      "..kkrrvvvvrk",
      "...krvvrrrk",
      "..kvrkkk",
      "..kk",
    ]);
  stamp(-10, shoulder, mail[id]);
  stamp(-7, shoulder + 8, [
    "kooccghhgccook",
    "kccocgkkgcocck",
    "kccccggggcccck",
    "kkkkkkkkkkkkkk",
  ]);
  if (archer) {
    for (const side of [-1, 1])
      layer(
        0,
        top + 7,
        () => stamp(7, 0, ["..kkkk", "kkyyek", "kyeek", "kqek", "kkk"]),
        side,
      );
  }
  stamp(-9, top, faces[id]);
  if (blink && !mage && id !== "paladin")
    for (const side of [-1, 1])
      layer(
        0,
        top + 9,
        () => {
          dot(2, 0, "e", 4, 2);
          dot(2, 1, "c", 4);
        },
        side,
      );
  if (mage) ink.star(-8, top + 7, "h", 1);
  // Arms drawn separately so the cuffs can cross the chest rim.
  return (handX: number, handY: number) => {
    for (const side of [-1, 1])
      layer(
        0,
        0,
        () => {
          const x = 10,
            y = shoulder + 2,
            elbow = 15 + Math.round(reach + 2 * bend),
            ey = Math.round((y + handY) / 2 + 3 - 2 * reach);
          const coat = mage ? "j" : archer ? "t" : "s";
          for (const [c, w] of [
            ["k", 6],
            [coat, 4],
          ] as const) {
            line(x, y, elbow, ey, c, w);
            line(elbow, ey, handX, handY, c, w);
          }
          line(
            elbow + 1,
            ey,
            handX + 1,
            handY,
            mage ? "z" : archer ? "a" : "l",
            1,
          );
          stamp(
            x - 2,
            y - 3,
            mage || archer
              ? [".kkkkk", "kggghgk", "kppjjpk", "kpgghgk", ".kkkkk"]
              : [
                  ".kkkkk",
                  "kiwlllk",
                  "kllbbbk",
                  "kbbbssk",
                  "kggghgk",
                  ".kkkkk",
                ],
          );
          stamp(elbow - 3, ey - 2, [
            ".kkkkk",
            "kghgggk",
            "kbllbsk",
            "kbbssk",
            ".kkk",
          ]);
          stamp(
            handX - 3,
            handY - 2,
            mage || archer
              ? [".kkkkk", "kyyyeek", "keeqeek", "kghgggk", ".kkkkk"]
              : [".kkkkk", "kwilblk", "kllbbsk", "khggggk", ".kkkkk"],
          );
        },
        side,
      );
  };
}
