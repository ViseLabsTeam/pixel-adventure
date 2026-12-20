import { bardRelease, druidRelease } from "../animation/support-spells";
import { necromancerRelease } from "../animation/necromancer-spells";
import { useEffect, useRef } from "react";
import type { GameView } from "@umbral/protocol";
import type { Preferences } from "./shared";
import { tableTheme, tableTension } from "./table-sound-music";
import {
  configureTableSounds,
  setTableTheme,
  playTableSound,
  stopTableSounds,
  tableSoundReady,
  unlockTableSound,
  type TableSoundKind,
} from "./table-sound";

type Event = GameView["events"][number];
type Hero = GameView["players"][number]["classId"];
const steps = {
  warrior: "warriorStep",
  archer: "archerStep",
  mage: "mageStep",
  druid: "druidStep",
  bard: "bardStep",
  necromancer: "necromancerStep",
  paladin: "paladinStep",
} satisfies Record<Hero, TableSoundKind>;
export function stepSound(actor: string): TableSoundKind {
  if (Object.hasOwn(steps, actor)) return steps[actor as Hero];
  return ["wisp", "moon-specter", "abyss-siren", "selene", "snake"].includes(
    actor,
  )
    ? "glide"
    : "march";
}

// El segundo sonido arranca al soltar la flecha, el hechizo o el arma.
const attacks = {
  warrior: {
    basic: ["warriorBasic", 0.39],
    special: ["warriorSpecial", 0.39],
    ultimate: ["warriorUltimate", 3700 / 7760],
  },
  paladin: {
    basic: ["paladinBasic", 0.69],
    special: ["paladinSpecial", 0.37],
    ultimate: ["paladinUltimate", 0.425],
  },
  druid: {
    basic: ["druidBasic", druidRelease],
    special: ["druidSpecial", druidRelease],
    ultimate: ["druidUltimate", druidRelease],
  },
  bard: {
    basic: ["bardBasic", bardRelease.basic],
    special: ["bardSpecial", bardRelease.special],
    ultimate: ["bardUltimate", bardRelease.ultimate],
  },
  necromancer: {
    basic: ["necromancerBasic", necromancerRelease("basic")],
    special: ["necromancerSpecial", necromancerRelease("special")],
    ultimate: ["necromancerUltimate", necromancerRelease("ultimate")],
  },
  mage: {
    basic: ["mageBasic", 0.52],
    special: ["mageSpecial", 0.52],
    ultimate: ["mageUltimate", 0.52],
  },
  archer: {
    basic: ["archerBasic", 2500 / 4050],
    special: ["archerSpecial", 2500 / 4050],
    ultimate: ["archerUltimate", 5750 / 8050],
  },
} satisfies Record<
  Hero,
  Record<"basic" | "special" | "ultimate", [TableSoundKind, number]>
>;
const foes = {
  goblin: 0.32,
  "goblin-archer": 460 / 750,
  wisp: 0.47,
  sentinel: 0.55,
  snake: 0.3,
  "final-boss": 0.38,
  "moon-specter": 0.4,
  "crystal-guardian": 0.55,
  "abyss-siren": 0.4,
  "cursed-willow": 0.4,
  selene: 0.4,
  "ash-miner": 0.43,
  "lava-imp": 0.35,
  "iron-warden": 0.49,
  "ember-smith": 0.4,
  varkhul: 0.48,
} as const satisfies Partial<Record<TableSoundKind, number>>;
export function attackAudio(
  actor: string,
  action: string,
  duration: number,
  reduced: boolean,
): { sound: TableSoundKind; at: number }[] {
  if (action === "counter") return [{ sound: "counter", at: 0 }];
  if (actor === "host") {
    const sound = action === "ultimate" ? "ailment" : "pull";
    return reduced
      ? [{ sound, at: 0 }]
      : [
          { sound: "spellDraw", at: 0 },
          { sound, at: Math.min(duration, 410) },
        ];
  }
  if (Object.hasOwn(foes, actor)) {
    const sound = actor as keyof typeof foes;
    return [{ sound, at: reduced ? 0 : Math.round(duration * foes[sound]) }];
  }
  if (
    !Object.hasOwn(attacks, actor) ||
    !(action === "basic" || action === "special" || action === "ultimate")
  )
    return [];
  const [sound, release] = attacks[actor as Hero][action];
  if (reduced) return [{ sound, at: 0 }];
  const at = Math.round(duration * release);
  return [
    {
      sound:
        actor === "archer"
          ? "bowDraw"
          : actor === "mage" ||
              actor === "druid" ||
              actor === "bard" ||
              actor === "necromancer" ||
              (actor === "paladin" && action !== "basic")
            ? "spellDraw"
            : "steelDraw",
      at: Math.max(0, at - 730),
    },
    { sound, at },
  ];
}

const cues = new Map<string, TableSoundKind>([
  ["DICE", "d6"],
  ["ATTACK_D20", "d20"],
  ["ATTACK_D6", "d6"],
  ["ATTACK_MISS_ROLL", "d20"],
  ["EQUIP", "equip"],
  ["UNEQUIP", "unequip"],
  ["DISCARD", "discard"],
  ["GATHER", "lotus"],
  ["OBELISK", "obelisk"],
  ["REVIVE", "revive"],
  ["CHEST", "chest"],
  ["LOOT", "loot"],
  ["POTION_BUFF", "buff"],
  ["POTION_CLEANSE", "cleanse"],
  ["PILLAR", "pillar"],
  ["WALL_BREAK", "pillar"],
  ["SPIRIT_STRIKE", "spiritStrike"],
  ["SPIRIT_TITHE", "spiritTithe"],
  ["BOSS_SUMMONED", "boss"],
  ["BLOCK", "guard"],
  ["OPPORTUNITY", "counter"],
  ["HAZARD", "reaction"],
  ["TRAP", "reaction"],
  ["ALARM", "alarm"],
  ["CROSS", "gate"],
  ["STATUS_DAMAGE", "ailment"],
  ["TALENT_LEARNED", "talent"],
  ["CHARM_TAKEN", "equip"],
  ["ABYSS_BUY", "equip"],
  ["ABYSS_VOTE", "ready"],
]);
export function boardAudio(events: readonly Event[], game: GameView) {
  const sounds = new Set<TableSoundKind>();
  for (const e of events) {
    const sound =
      e.kind === "HEAL"
        ? e.source === "FOUNTAIN"
          ? "fountain"
          : "heal"
        : e.kind === "ENCOUNTER"
          ? game.encounterMode === "COMBAT"
            ? "alarm"
            : "calm"
          : cues.get(e.kind);
    if (sound) sounds.add(sound);
  }
  // La fase enemiga puede confirmar muchas acciones en la misma revisión.
  if (sounds.has("buff") || sounds.has("cleanse")) sounds.delete("heal");
  return [...sounds].slice(0, 3);
}
export function resultSound(
  events: readonly Event[],
): TableSoundKind | undefined {
  const kinds = new Set(events.map((e) => e.kind));
  if (kinds.has("LUNAR_PHASE")) return "phase";
  if (kinds.has("LEVEL_UP")) return "level";
  if (kinds.has("XP_GAINED")) return "xp";
  if (kinds.has("TURN") && !kinds.has("STAGE")) return "turn";
}

const transitions = new Map<string, TableSoundKind>([
  ["WON", "win"],
  ["LOST", "loss"],
  ["TREASURE", "treasure"],
  ["ROOM_START", "stage"],
  ["STAGE", "stage"],
  ["START", "stage"],
  ["CHEST_OPEN", "open"],
  ["READY", "ready"],
]);
export function transitionSound(
  previous: GameView | undefined,
  next: GameView,
) {
  if (
    !previous ||
    previous.id !== next.id ||
    previous.revision + 1 !== next.revision
  )
    return;
  const prior = new Set(previous.events.map((e) => e.id));
  const fresh = new Set(
    next.events.filter((e) => !prior.has(e.id)).map((e) => e.kind),
  );
  if (
    next.bossIntroUntil &&
    next.bossIntroUntil > next.serverNow &&
    previous.bossIntroUntil !== next.bossIntroUntil
  )
    return next.dungeon?.finale
      ? "boss"
      : next.stage === 3
        ? "anvil-call"
        : next.stage === 2
          ? "tide-call"
          : "crown-call";
  for (const [kind, sound] of transitions) if (fresh.has(kind)) return sound;
  if (next.dungeon?.treasure)
    for (const kind of fresh) {
      const sound = cues.get(kind);
      if (sound) return sound;
    }
}

// El tablero se desmonta entre salas y al presentar el resultado. La mesa
// escucha esas transiciones una sola vez y espera a que termine el golpe final.
export function useTableSoundEvents(
  game: GameView | null | undefined,
  prefs: Preferences,
  finishing: boolean,
) {
  const last = useRef<GameView | undefined>(undefined);
  const id = game?.id;
  const outsideBoard = game?.status !== "ACTIVE" || !!game?.dungeon?.treasure;
  useEffect(() => {
    if (!id) return;
    configureTableSounds(prefs);
    if (!outsideBoard || !prefs.tableSound || !prefs.volume) return;
    const enable = () => {
      if (!tableSoundReady()) void unlockTableSound();
    };
    window.addEventListener("pointerdown", enable);
    window.addEventListener("keydown", enable);
    return () => {
      window.removeEventListener("pointerdown", enable);
      window.removeEventListener("keydown", enable);
    };
  }, [id, prefs, outsideBoard]);
  useEffect(
    () => () => {
      if (id) stopTableSounds();
    },
    [id],
  );
  useEffect(() => {
    if (finishing || !game) return;
    const next = tableTheme(game);
    if (
      !game.animationPending ||
      next === "omen" ||
      last.current?.id !== game.id ||
      game.status !== "ACTIVE" ||
      game.paused
    )
      setTableTheme(next, tableTension(game, next));
    // La presentación termina aunque aún no haya llegado otra revisión.
    // El cambio de sala, pausa o desconexión cancela la transición pendiente.
    const until = game.bossIntroUntil;
    if (next !== "omen" || !until) return;
    const timer = window.setTimeout(() => {
      const theme = tableTheme({ ...game, serverNow: until });
      setTableTheme(theme, tableTension(game, theme));
    }, until - game.serverNow);
    return () => window.clearTimeout(timer);
  }, [game, finishing]);
  useEffect(() => {
    if (finishing) return;
    const previous = last.current;
    last.current = game ?? undefined;
    if (!game) return;
    const cue = transitionSound(previous, game);
    if (cue) playTableSound(cue, prefs);
  }, [game, prefs, finishing]);
}
