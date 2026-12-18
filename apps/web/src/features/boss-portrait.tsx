// Medio busto de 18 × 36. El eje central pasa entre las columnas 17 y 18.
const busts = {
  king: [
    ".................k",
    "................ky",
    "...............kyw",
    "..............kywh",
    ".......kk....kywhh",
    ".......kyk..kywhhy",
    ".......khykkywhyyy",
    ".......kwhyyhyyooc",
    "........khhyyyocmt",
    "........kyyoohcotw",
    "........kbboyyyoct",
    "........kyhhwwwyyy",
    ".........kbooooobb",
    "kk......ksggglllll",
    "klk....ksgllhhllll",
    "khlkk.ksglhhlllglh",
    ".klllkggggllllsggl",
    ".klsggllkkkkglldgl",
    "..klbsllgsggkkkggg",
    "..klsbgggkyywkkkgg",
    "...klsbglkcyyhkdll",
    "...kgdsllgkkkgglhl",
    "....kykggllglgglhh",
    "....kyksglhgggddss",
    "....kkkslgwggggggl",
    ".......kswwgkkgggg",
    "......kkswfkkmkkkk",
    "....kkwwsgfwwffvvv",
    "..kkwwfwksgggggggl",
    ".kwwffwwvksgglllll",
    "kwwfwffvfvkssssggg",
    "kwffwfvcrrvkkkkkkk",
    "kfvvrrrccrrroyhhyy",
    "kvccrccrroohyyoctw",
    "kcrrcmmoyhhyyocmtw",
    "krmmooyyyooocccctt",
  ],
  selene: [
    "...........k.....k",
    "..........ktk...kw",
    ".........kti....kt",
    ".........ki....kit",
    "........kti....ktj",
    "........kiik..ktja",
    "...k...kailkkkwjaa",
    "..ktk..kailikwtaik",
    "..kjik.kbiwljjikwa",
    "..kbjikkbhhwwhhkij",
    "...kbjkbkkgyyghyhj",
    "...ktihiiaogyhhohm",
    "...kaoajjjbygyybwt",
    "...kbojalbbhagggba",
    "....kijbbiihggghaa",
    "....kijaliggbhgybb",
    "...ktjbliibhygyaaa",
    "...ktilbiibhbbgggi",
    "...kjiaiibbiibbbbi",
    "..kjiialiibkkkkiib",
    "..ktjbalibiktttkkb",
    "..kijlaiibibwwjkii",
    ".ktjliaiiaiiijiiii",
    ".kjibahltbbiiiiiii",
    ".kiijahgibbbiiliii",
    "kjiiaithkbbbiiaabb",
    "kijbalhgbgkbbiiiii",
    "kjiiliggaahkkbbiii",
    "kiikijjabbhhykbkkk",
    "kbktjjbakbbyhyykaj",
    "kkjaibakaikbygghht",
    "kjihggghibakboghwt",
    "kjoahyyhgijkkbohtt",
    "koahggyagjjibkkogt",
    "koggybbaahhbikakoh",
    "khyyaakbboyyiiajko",
  ],
  varkhul: [
    "...kk",
    "..khk",
    "..khk...........kk",
    ".kwhk..........kyh",
    ".khyk.........kohy",
    ".khyok.......kkoyc",
    "khyook......kssvyc",
    "khyobk.....ksvbsyc",
    "kyohyk....ksvbdsby",
    "kyyhyoookkkvbdsdsy",
    ".koyhhoykdbdddsdsc",
    ".kbyhhoyoddsdsddsc",
    "..kboyoookdscsddsc",
    "...kbbokssbscbbdsc",
    "....kkkvsddscdcbbc",
    ".....kvsssckkksssc",
    ".....kvbskkycckkks",
    ".....ksdskyhwhhykk",
    ".....kssdkccyhwwww",
    ".....kssdskkccyyhw",
    ".....ksddvbbkkkkch",
    "...k.kddsdvbbsskch",
    "..kvkkdddsdsbbskcy",
    "..kvsksdsdsdcbbkcy",
    "..kbsksdsddscdskcy",
    "..kbsdkdskdscddkcy",
    ".kkbsskdskddcsdkcc",
    "kbbvvvskdkdsscdkck",
    "kvvbbssbkkdsscckkd",
    "kbsccdsddkkkdsckdr",
    "kscyhcksddsskkkkrr",
    "kssccbbvssbbbkkmrc",
    "kdbvbsddddkddkrrcc",
    "ksddkddkdddkyhyyhy",
    "kdckdkrrmrrkyobbbc",
    "kcskmrrccrmoykdddc",
  ],
};
const palette: Record<string, string> = {
  k: "#100e21",
  b: "#634365",
  s: "#276244",
  d: "#17333a",
  g: "#4b9543",
  l: "#94c94c",
  h: "#fff18d",
  w: "#fffbea",
  y: "#ffb426",
  o: "#cb6622",
  m: "#581731",
  r: "#ab1a36",
  c: "#ff5825",
  t: "#7cfeff",
  j: "#2dcfc9",
  v: "#987486",
  f: "#d6b89b",
  a: "#1e285b",
  i: "#c8e6ff",
};
type Bust = keyof typeof busts;
function draw(bust: Bust) {
  const colors = { ...palette };
  if (bust === "selene")
    Object.assign(colors, { g: "#c196fc", l: "#6270db", b: "#626bc0" });
  if (bust === "varkhul")
    Object.assign(colors, { s: "#423452", d: "#211c35", v: "#857488" });
  const paths = new Map<string, string>();
  busts[bust].forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      const color = colors[line[x]];
      if (color)
        paths.set(
          color,
          (paths.get(color) ?? "") + "M" + x + " " + y + "h1v1h-1z",
        );
    }
  });
  return [...paths].map(([color, d]) => (
    <path key={color} fill={color} d={d} />
  ));
}
const portraits = {
  king: draw("king"),
  selene: draw("selene"),
  varkhul: draw("varkhul"),
};
export function BossPortrait({ bust }: { bust: Bust }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 36 36" shapeRendering="crispEdges">
      <g>{portraits[bust]}</g>
      <g transform="translate(36 0) scale(-1 1)">{portraits[bust]}</g>
    </svg>
  );
}
