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
  necromancer: [
    ".......kkkk",
    ".....kkdssdk",
    "....kdsbpdsdk",
    "...kdspjjpssdk",
    "..kdsjpkkpjpsdk",
    ".kdspklyyilkpjdk",
    ".kdjkiieeyyikpjdk",
    "kdpkieqqeeqqikppdk",
    "kdjkqkkkeekkkqkjdk",
    "kdpkeimkeekmiekkpk",
    "kdpkeqqeyyeqqekpdk",
    "kdpkleeqeeqeelkpdk",
    ".kdkliyqccqyilkdk",
    ".kpdkliiyyiilkppk",
    "..kdpklwiwwlkpdk",
    "...kkdklwwlkdkk",
    ".....kkliilkk",
    ".......kllk",
    "........kk",
  ],
  druid: [
    "....kkkoooookk",
    "..kkcooggoooockk",
    ".kcoofooofooqqock",
    ".kqgfofqoocfofqck",
    "kqoghghgmmghghgoqk",
    "koffqegmwmgeyffoqk",
    "koofeeygmgyeeqfock",
    "kqfckkeeyyeekkoock",
    "koqewmkyeeykmweoqk",
    "kofewGkyyyykGwefok",
    "kqoqeyyyyyyyyeqoqk",
    "kofqeyyeeeeyyeqqfk",
    ".kockeyyvvyyekcok",
    ".kfqckqeeeeqkcofk",
    "..koqckkkkkkcoqk",
    "..kcqok....koqck",
    ".kqofqk....kqook",
    "..koqk......kcqok",
  ],
  bard: [
    "....kkkkkkkk",
    "...kvffffvvvkk",
    "..kvffvvvvvvrkk",
    "..kghhhhggggggrk",
    "kkfvvvhmmhvvvvvrkk",
    "kffvvvvggvvvrrrrrk",
    ".kkkccccccccccckk",
    ".kockkeeyyeekkock",
    "kqcewukyeeykuwecqk",
    "kcoewtkyyyyktweock",
    "khqeyyyyyyyyyyeqhk",
    ".kceyyqccccqyyeck",
    "..kcqccqeeqccqck",
    "...kceeyyyyeeck",
    "....keeqccqeek",
    ".....kkqccqkk",
    ".......kcck",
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
  necromancer: [
    "kssddppkkddkkppddssk",
    "kpddkkbbggggbbkkddpk",
    ".kjpdkkgihhigkkdpjk",
    ".kpkkdggiwwiggdkpk",
    "..kkpjppghhgppjpkk",
    "..kdpjpgpiippgjpdk",
    "...kdpkpjggjpkkdk",
    "...kdpkkjjjjkkpdk",
  ],
  druid: [
    "kLLUUULGghhgGLUUULLk",
    "kGLLLGGghmmhgGGLLLGk",
    ".kGLLULGghhgGLULLGk",
    ".kGGGLLgGUUGgLLGGGk",
    "..kLLGgLLGGLLgGLLk",
    "..kGGgLLGggGLLgGGk",
    "...kgLLGghhgGLLgk",
    "...kgGLLGggGLLGgk",
  ],
  bard: [
    "kjppvggghwwhgggvppjk",
    "kppvfvvvvhhvvvvfvppk",
    ".krvvghvghhgvhgvvrk",
    ".krvvgvvghhgvvgvvrk",
    "..krvvgvghhvgvvrk",
    "..krrgvrghhgrvgrrk",
    "...kvgvvghhgvvgvk",
    "...krrggghhgggrrk",
  ],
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
    necromancer = id === "necromancer",
    warrior = id === "warrior",
    druid = id === "druid",
    bard = id === "bard";
  const cloak = necromancer
      ? "d"
      : warrior
        ? "v"
        : druid
          ? "G"
          : mage || bard
            ? "p"
            : "n",
    fold = necromancer
      ? "p"
      : warrior
        ? "f"
        : druid
          ? "L"
          : mage || bard
            ? "j"
            : "t";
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
  if (druid) {
    for (const side of [-1, 1])
      layer(
        0,
        top,
        () => {
          line(4, 3, 10, -1, "g", 2);
          line(10, -1, 10, -5, "g", 2);
          line(10, -2, 13, -3, "h");
          line(7, 1, 6, -3, "h");
          dot(10, -6, "h");
          stamp(8, 1, ["....k", "..kUk", "kUULk", "kLLGk", "kGGk"]);
        },
        side,
      );
    stamp(-12, top + 13, [
      ".kcoqk",
      "kofgoqk",
      ".kqoock",
      "..kfqok",
      ".kgggk",
      "..kock",
      "...kk",
    ]);
  }
  stamp(-9, top, faces[id]);
  if (bard) {
    stamp(-15, top - 3, [
      ".kkkkk",
      "kmTTTTkk",
      "kTmTmTTTkk",
      "kTkkmTmTTTk",
      "kmk..kmTmTTk",
      "kk....kkkmTTk",
      ".........kmmk",
      "..........kgk",
    ]);
  }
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
          const coat = necromancer
            ? "p"
            : druid
              ? "L"
              : bard
                ? "i"
                : mage
                  ? "j"
                  : archer
                    ? "t"
                    : "s";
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
            necromancer
              ? "j"
              : druid
                ? "U"
                : bard
                  ? "h"
                  : mage
                    ? "z"
                    : archer
                      ? "a"
                      : "l",
            1,
          );
          stamp(
            x - 2,
            y - 3,
            necromancer
              ? [".kkkkk", "kdsssdk", "ksddppk", "kppjjpk", ".kk.kk"]
              : druid
                ? [".kkkkk", "kUUUUUk", "kULLLGk", "kLgghgk", ".kkkkk"]
                : bard
                  ? [".kkkkk", "kghhhgk", "kvfffvk", "kvgghgk", ".kkkkk"]
                  : mage || archer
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
            mage || archer || bard || druid || necromancer
              ? [".kkkkk", "kyyyeek", "keeqeek", "kghgggk", ".kkkkk"]
              : [".kkkkk", "kwilblk", "kllbbsk", "khggggk", ".kkkkk"],
          );
        },
        side,
      );
  };
}
