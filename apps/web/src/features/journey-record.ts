import {
  classSchema,
  challengeSchema,
  type GameView,
  type PlayerView,
  type Challenge,
} from "@umbral/protocol";
import { medals } from "./expedition-results";

type Hero = PlayerView["classId"];
type Stat = (typeof medals)[number]["key"];
type Marks = {
  hero: Hero;
  best: Partial<Record<Stat, number>>;
  waves: number;
  campaign: boolean;
  duel: boolean;
};
type Ending = {
  stamp: string;
  date: number;
  hero: Hero;
  challenge: Challenge;
  mode: "campaign" | "duel" | "abyss";
  won: boolean;
  depth: number;
  medals: number;
};
export type Journey = { marks: Marks[]; recent: Ending[] };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const storageKey = "umbral.journey.v1";
const limit = 12;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const count = (n: unknown): n is number =>
  typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

function validMarks(v: unknown): v is Marks {
  return (
    isObject(v) &&
    Object.keys(v).length === 5 &&
    classSchema.safeParse(v.hero).success &&
    count(v.waves) &&
    typeof v.campaign === "boolean" &&
    typeof v.duel === "boolean" &&
    isObject(v.best) &&
    Object.entries(v.best).every(
      ([key, n]) => count(n) && medals.some((m) => m.key === key),
    )
  );
}

function validEnding(v: unknown): v is Ending {
  return (
    isObject(v) &&
    Object.keys(v).length === 8 &&
    typeof v.stamp === "string" &&
    /^[0-9a-f]{16}-\d{1,16}$/.test(v.stamp) &&
    count(v.date) &&
    v.date < 8.64e15 &&
    classSchema.safeParse(v.hero).success &&
    challengeSchema.safeParse(v.challenge).success &&
    typeof v.won === "boolean" &&
    count(v.medals) &&
    v.medals <= medals.length &&
    count(v.depth) &&
    (v.mode === "abyss"
      ? !v.won
      : v.mode === "duel"
        ? v.depth === 0
        : v.mode === "campaign" && v.depth >= 1 && v.depth <= 9)
  );
}

function validBook(v: unknown): v is Journey {
  if (!isObject(v) || Object.keys(v).length !== 2) return false;
  const { marks, recent } = v;
  return (
    Array.isArray(marks) &&
    marks.length <= classSchema.options.length &&
    marks.every(validMarks) &&
    new Set(marks.map((m) => m.hero)).size === marks.length &&
    Array.isArray(recent) &&
    recent.length <= limit &&
    recent.every(validEnding) &&
    new Set(recent.map((e) => e.stamp)).size === recent.length &&
    recent.every((e) => marks.some((m) => m.hero === e.hero))
  );
}

export function readJourney(storage?: Store): Journey | "blocked" | "invalid" {
  let raw;
  try {
    raw = (storage ?? localStorage).getItem(storageKey);
  } catch {
    return "blocked";
  }
  if (raw === null) return { marks: [], recent: [] };
  if (raw.length > 16_384) return "invalid";
  try {
    const data: unknown = JSON.parse(raw);
    return validBook(data) ? data : "invalid";
  } catch {
    return "invalid";
  }
}

export function clearJourney(storage?: Store) {
  try {
    (storage ?? localStorage).removeItem(storageKey);
    return true;
  } catch {
    return false;
  }
}

export function recordJourney(
  game: GameView,
  playerId: string | null,
  storage?: Store,
) {
  if (
    !playerId ||
    !game.dungeon ||
    game.storageError ||
    game.animationPending ||
    (game.status !== "LOST" && game.status !== "WON")
  )
    return;
  const player = game.players.find((p) => p.id === playerId);
  if (!player) return;
  const book = readJourney(storage);
  if (typeof book === "string") return book;
  // El identificador público del personaje permanece en la revancha. Usamos
  // solo su sufijo y la revisión terminal, sin guardar códigos de la mesa.
  const stamp =
    playerId.replaceAll("-", "").slice(-16).toLowerCase() + "-" + game.revision;
  if (book.recent.some((e) => e.stamp === stamp)) return "saved";
  const hero = player.classId;
  const mode = game.abyss ? "abyss" : game.dungeon.finale ? "duel" : "campaign";
  const depth = game.abyss
    ? game.abyss.wave - 1
    : mode === "duel"
      ? 0
      : ((game.stage ?? 1) - 1) * 3 + game.dungeon.room;
  const won = game.status === "WON";
  let marks = book.marks.find((m) => m.hero === hero);
  if (!marks) {
    marks = { hero, best: {}, waves: 0, campaign: false, duel: false };
    book.marks.push(marks);
  }
  if (mode === "abyss") marks.waves = Math.max(marks.waves, depth);
  else if (won) marks[mode] = true;
  let earned = 0;
  for (const { key, goal } of medals) {
    const n = player.battleStats?.[key];
    if (n === undefined) continue;
    marks.best[key] = Math.max(marks.best[key] ?? 0, n);
    if (n >= goal) earned++;
  }
  book.recent.unshift({
    stamp,
    hero,
    mode,
    depth,
    won,
    medals: earned,
    challenge: game.dungeon.challenge ?? "normal",
    date: Date.now(),
  });
  book.recent = book.recent.slice(0, limit);
  if (!validBook(book)) return "invalid";
  try {
    (storage ?? localStorage).setItem(storageKey, JSON.stringify(book));
    return "saved";
  } catch {
    return "blocked";
  }
}
