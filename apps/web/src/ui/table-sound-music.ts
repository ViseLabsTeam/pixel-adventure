import type { GameView } from "@umbral/protocol";

// Partituras propias. Cada escenario conserva su motivo al entrar en combate.
const scores = {
  home: {
    root: 50,
    bpm: 80,
    bass: [0, -2, -4, -5, 0, 3, -2, -5],
    melody: [19, 21, 24, 22, 19, 17, 14, 12],
  },
  wager: {
    root: 45,
    bpm: 116,
    bass: [0, 3, 2, 1, 0, -2, -5, -1],
    melody: [19, 24, 23, 22, 19, 17, 14, 20],
  },
  debt: {
    root: 45,
    bpm: 152,
    bass: [0, 1, -2, -1, 0, 3, 1, -1],
    melody: [31, 25, 29, 27, 24, 27, 25, 20],
  },
  omen: {
    root: 43,
    bpm: 80,
    bass: [0, 0, 1, 0, 0, -2, 0, 1],
    melody: [7, 12, 13, 14, 17, 13, 7, 6],
  },
  siege: {
    root: 45,
    bpm: 150,
    bass: [0, 1, 0, 1, -2, -5, -2, -1],
    melody: [24, 20, 19, 20, 17, 22, 17, 18],
  },
  undertow: {
    root: 46,
    bpm: 148,
    bass: [0, 1, 3, 1, -4, -2, 1, -5],
    melody: [31, 25, 27, 20, 27, 25, 20, 19],
  },
  mines: {
    root: 44,
    bpm: 106,
    bass: [0, 0, -5, -4, 0, 3, 0, 1],
    melody: [12, 7, 19, 15, 13, 17, 18, 15],
  },
  foundry: {
    root: 44,
    bpm: 122,
    bass: [0, 3, 0, 1, -2, -6, -4, -1],
    melody: [24, 18, 19, 13, 12, 17, 13, 19],
  },
  obsidian: {
    root: 41,
    bpm: 128,
    bass: [0, 0, -1, 0, 5, 6, 1, -2],
    melody: [12, 13, 18, 19, 24, 18, 20, 17],
  },
  inferno: {
    root: 41,
    bpm: 154,
    bass: [0, 1, -1, 3, 0, 6, 1, 5],
    melody: [24, 25, 18, 22, 19, 18, 20, 24],
  },
  courtyard: {
    root: 50,
    bpm: 82,
    bass: [0, -2, -5, -7, 0, 3, -2, -5],
    melody: [12, 19, 22, 21, 17, 19, 14, 12],
  },
  ruins: {
    root: 50,
    bpm: 117,
    bass: [0, 0, -2, -5, 3, 0, -5, -7],
    melody: [12, 19, 22, 21, 17, 14, 15, 12],
  },
  ramparts: {
    root: 50,
    bpm: 125,
    bass: [0, -2, 0, 3, 5, 3, 0, -2],
    melody: [19, 17, 22, 24, 21, 15, 12, 14],
  },
  sanctuary: {
    root: 49,
    bpm: 74,
    bass: [0, -5, 3, -2, -7, -5, 0, -2],
    melody: [19, 24, 26, 27, 23, 19, 15, 14],
  },
  tide: {
    root: 49,
    bpm: 108,
    bass: [0, 3, -2, -2, 0, -5, -4, -2],
    melody: [19, 24, 26, 27, 23, 22, 19, 15],
  },
  depths: {
    root: 49,
    bpm: 120,
    bass: [0, -4, 0, -4, -2, 0, 3, 1],
    melody: [24, 19, 23, 26, 20, 19, 15, 13],
  },
  eclipse: {
    root: 46,
    bpm: 136,
    bass: [0, 3, 1, -4, 0, 1, -2, -5],
    melody: [19, 22, 25, 20, 19, 20, 17, 14],
  },
  boss: {
    root: 45,
    bpm: 132,
    bass: [0, 1, 0, -2, 0, 3, 1, -5],
    melody: [12, 20, 19, 17, 15, 22, 20, 14],
  },
  treasure: {
    root: 55,
    bpm: 92,
    bass: [0, 4, -3, 5, 0, 4, -3, 2],
    melody: [16, 19, 24, 26, 23, 19, 14, 16],
  },
};
export type Theme = keyof typeof scores;
export type Tension = "steady" | "wounded" | "critical";

function isBattle(theme: Theme) {
  return !["home", "omen", "treasure", "sanctuary", "courtyard"].includes(
    theme,
  );
}

// La mesa responde a quien está en mayor peligro, aunque jueguen los seis.
export function tableTension(
  game: GameView,
  theme = tableTheme(game),
): Tension {
  if (!theme || !isBattle(theme)) return "steady";
  let tension: Tension = "steady";
  for (const p of game.players) {
    if (p.hp * 4 <= p.stats.maxHp) return "critical";
    if (p.hp * 2 <= p.stats.maxHp) tension = "wounded";
  }
  return tension;
}

function bossTheme(game: GameView): Theme | undefined {
  const boss = game.enemies.find(
    (e) =>
      (game.dungeon?.finale
        ? e.archetypeId === "host"
        : ["final-boss", "selene", "varkhul"].includes(e.archetypeId)) &&
      (game.dungeon || (e.hp > 0 && e.vision?.state === "alert")),
  );
  if (!boss && !game.dungeon) return;
  if ((game.bossIntroUntil ?? 0) > game.serverNow) return "omen";
  const second = boss && boss.hp > 0 && boss.hp * 2 <= boss.maxHp;
  if (game.dungeon?.finale && game.stage === 3 && boss)
    return second ? "debt" : "wager";
  if (game.stage === 3) return second ? "inferno" : "obsidian";
  if (game.stage === 2) return second ? "undertow" : "eclipse";
  return second ? "siege" : "boss";
}

export function tableTheme(game: GameView): Theme | undefined {
  if (game.status !== "ACTIVE" || game.paused) return;
  if (game.dungeon?.treasure) return "treasure";
  const lunar = game.stage === 2;
  if (game.dungeon) {
    if (game.dungeon.room === 3) return bossTheme(game);
    if (game.stage === 3) return game.dungeon.room === 2 ? "foundry" : "mines";
    if (game.dungeon.room === 2) return lunar ? "depths" : "ramparts";
    return lunar ? "tide" : "ruins";
  }
  if (game.encounterMode !== "COMBAT") return lunar ? "sanctuary" : "courtyard";
  return bossTheme(game) ?? (lunar ? "tide" : "ruins");
}

export const scoreRate = 16000;
const sine = Float32Array.from({ length: 4096 }, (_, i) =>
  Math.sin((i * Math.PI) / 2048),
);

type Instrument =
  | "bass"
  | "wind"
  | "pluck"
  | "drum"
  | "horn"
  | "snare"
  | "choir"
  | "iron"
  | "anvil";
type Note = (
  at: number,
  length: number,
  key: number,
  level: number,
  voice: Instrument,
) => void;

// El rey alterna sus llamadas de cuerno con la respuesta de la guardia.
function march(
  note: Note,
  at: number,
  low: number,
  lead: number,
  rage: boolean,
) {
  note(at, 1.45, lead, 0.15, "horn");
  note(at + 1.5, 0.45, lead - 5, 0.11, "horn");
  note(at + 2, 1.75, low + 12, 0.135, "horn");
  if (rage) note(at + 2, 1.75, low + 19, 0.1, "horn");
  for (const pulse of [0, 2]) {
    note(at + pulse, 0.8, 39, 0.21, "drum");
    note(at + pulse + 1, 0.45, 56, 0.13, "snare");
    if (rage) {
      note(at + pulse + 0.5, 0.55, low, 0.17, "pluck");
      note(at + pulse + 1.5, 0.33, 53, 0.1, "snare");
      note(at + pulse + 1.75, 0.21, 53, 0.08, "snare");
    }
  }
}

// En el santuario, el canto flota sobre tresillos de cristal con eco.
function tideSong(
  note: Note,
  at: number,
  low: number,
  lead: number,
  rage: boolean,
) {
  note(at, 4.4, lead, 0.145, "choir");
  note(at + 2, 2.7, low + 19, 0.12, "choir");
  for (const pulse of [0, 2]) {
    note(at + pulse, 1.05, 42, 0.16, "drum");
    const keys = [low + 12, low + 19, lead, low + 24, lead, low + 19];
    for (let i = 0; i < 6; i += rage ? 1 : 2) {
      note(at + pulse + i / 3, 1.42, keys[i], 0.124, "pluck");
      note(at + pulse + (i + 2) / 3, 1.8, keys[i] + 12, 0.034, "pluck");
    }
    if (rage) note(at + pulse + 4 / 3, 0.61, low, 0.18, "pluck");
  }
}

// Varkhul marca 3+3+2 sobre el yunque. La segunda fase duplica el riff.
function forge(
  note: Note,
  at: number,
  low: number,
  lead: number,
  rage: boolean,
) {
  for (const pulse of [0, 1.5, 3]) {
    const key = pulse === 1.5 ? low + 7 : low;
    note(at + pulse, 0.9, key, 0.15, "iron");
    note(at + pulse, 0.59, 36, 0.215, "drum");
    if (rage) note(at + pulse + 0.5, 0.52, key + 12, 0.125, "iron");
  }
  note(at + 1, 1.68, lead + 12, 0.092, "anvil");
  note(at + 2, 1.6, lead, 0.13, "iron");
  if (rage) note(at + 3, 1.8, low + 31, 0.1, "anvil");
}

// El clave toca a contratiempo. Las cartas caen en pares y las voces
// contestan en el último pulso. El segundo acto duplica las subdivisiones.
function cards(
  note: Note,
  at: number,
  low: number,
  lead: number,
  rage: boolean,
) {
  for (const beat of [0, 2]) {
    note(at + beat, 0.75, beat ? low + 7 : low, 0.132, "pluck");
    note(at + beat, 0.45, 40, 0.13, "drum");
    for (const pulse of [0.55, 0.72])
      note(at + beat + pulse, 0.12, 67, 0.046, "snare");
    note(at + beat + 1, 0.56, low + 12, 0.074, "pluck");
    note(at + beat + 1, 0.54, low + 19, 0.07, "pluck");
    if (rage) {
      note(at + beat + 1.5, 0.35, 40, 0.12, "drum");
      note(at + beat + 1.75, 0.32, lead - 1, 0.072, "pluck");
    }
  }
  note(at + 0.25, 1.13, lead, 0.124, "pluck");
  note(at + 1.5, 0.49, lead - 1, 0.12, "pluck");
  note(at + 2, 1.33, lead - 5, 0.12, "pluck");
  note(at + 2.75, 1.87, lead - 12, 0.094, "choir");
  if (rage) note(at + 0.24, 2.64, lead - 12, 0.087, "choir");
}
function bossArrangement(theme: Theme) {
  if (theme === "wager" || theme === "debt") return cards;
  if (theme === "boss" || theme === "siege") return march;
  if (theme === "eclipse" || theme === "undertow") return tideSong;
  if (theme === "obsidian" || theme === "inferno") return forge;
}

type Part = "theme" | "pulse" | "rush";

// Ocho compases idénticos en duración para que ninguna capa se desfase.
// Las colas que cruzan el último pulso se mezclan en el primero.
export function renderScore(theme: Theme, part: Part = "theme") {
  const { bpm, root, bass, melody } = scores[theme];
  const beat = (scoreRate * 60) / bpm;
  const samples = new Float32Array(Math.round(32 * beat));
  const combat = isBattle(theme);
  const glass = [
    "treasure",
    "sanctuary",
    "tide",
    "depths",
    "eclipse",
    "undertow",
  ].includes(theme);
  const lava = ["mines", "foundry", "obsidian", "inferno"].includes(theme);
  const second = ["siege", "undertow", "inferno", "debt"].includes(theme);
  const arrange = bossArrangement(theme);
  // Viento en el patio, oleaje en el santuario y rescoldos en la fragua.
  // El ruido filtrado vuelve a cero en ambos extremos del compás completo.
  let seed = 917,
    breeze = 0,
    crackle = 0;
  for (let i = 0; part === "theme" && i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    breeze += (noise - breeze) * (glass ? 0.14 : 0.042);
    if (lava) crackle = noise > 0.9991 ? 0.11 : crackle * 0.992;
    const swell =
      (1 + sine[Math.floor((i * 4096) / (beat * (glass ? 8 : 16))) & 4095]) *
      0.5;
    samples[i] =
      (breeze * (0.034 + 0.086 * swell) + crackle * noise) *
      Math.min(1, i / 1300, (samples.length - i - 1) / 1300);
  }
  function note(
    at: number,
    length: number,
    key: number,
    level: number,
    voice: Instrument,
  ) {
    const index = Math.round(at * beat);
    const count = Math.floor(beat * length);
    const stride = (440 * 2 ** ((key - 69) / 12) * 4096) / scoreRate;
    const attack =
      voice === "wind" || voice === "choir"
        ? 0.14
        : voice === "bass"
          ? 0.056
          : voice === "horn"
            ? 0.025
            : 0.008;
    const partial = voice === "pluck" && glass ? 3.01 : 2;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const envelope = Math.min(1, i / (attack * scoreRate)) * (1 - t);
      const phase = i * stride * (voice === "drum" ? 1.6 - 0.75 * t : 1);
      const fundamental = sine[phase & 4095];
      let value =
        fundamental +
        0.21 * sine[(phase * partial) & 4095] +
        (voice === "pluck" ? 0.16 * sine[(phase * 4.01) & 4095] : 0);
      if (voice === "horn")
        value +=
          0.33 * sine[(phase * 3) & 4095] + 0.15 * sine[(phase * 5) & 4095];
      if (voice === "choir")
        value =
          0.62 * fundamental +
          0.57 * sine[(phase * 1.006) & 4095] +
          0.23 * sine[(phase * 2.996) & 4095];
      if (voice === "iron")
        value =
          fundamental +
          0.49 * sine[(phase * 1.5) & 4095] +
          0.29 * sine[(phase * 3.015) & 4095] +
          0.18 * sine[(phase * 5) & 4095];
      if (voice === "anvil")
        value =
          fundamental +
          0.5 * sine[(phase * 2.71) & 4095] +
          0.31 * sine[(phase * 4.31) & 4095];
      if (voice === "snare") {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        value = (seed / 2147483648 - 1 + 0.46 * fundamental) * (1 - t);
      }
      samples[(index + i) % samples.length] +=
        level *
        value *
        envelope *
        (voice === "pluck" || voice === "drum" ? 1 - t : 1);
    }
  }
  for (let bar = 0; bar < 8; bar++) {
    const at = bar * 4,
      low = root + bass[bar];
    if (part === "pulse") {
      // Dos parches graves a modo de latido. El segundo queda a contratiempo.
      for (const beat of [at, at + 2]) {
        note(beat, 0.72, 33, 0.18, "drum");
        note(beat + (glass ? 1 / 3 : 0.375), 0.46, 41, 0.14, "drum");
      }
      continue;
    }
    if (part === "rush") {
      // La figura urgente sigue el bajo y el color de cada escenario.
      const rhythm = glass ? [0, 1 / 3, 2 / 3] : [0, 0.5];
      for (let i = 0; i < 4; i++) {
        for (const offset of rhythm) {
          const key = low + (offset ? 19 : i % 2 ? 24 : 12);
          note(
            at + i + offset,
            0.48,
            key,
            offset ? 0.078 : 0.108,
            lava ? "iron" : "pluck",
          );
        }
      }
      note(at + 3.5, 0.36, 48, 0.093, "snare");
      note(at + 3.75, 0.23, 52, 0.077, "snare");
      continue;
    }
    note(at, 4.45, low - 12, 0.15, "bass");
    note(at + 0.04, 3.78, low + 7, 0.058, "wind");
    if (theme === "home") {
      // El arpegio acompaña la llamada y la respuesta del viento.
      const third = [3, 4, 4, 3, 3, 4, 4, 4][bar];
      const phrase = [0, 7, 12, 7, 12 + third, 7];
      phrase.forEach((step, i) =>
        note(at + 0.5 * i, 1.45, low + step, 0.056, "pluck"),
      );
      note(at + 0.5, 3.35, root + melody[bar], 0.105, "wind");
      if (bar % 2 === 0)
        note(at + 3, 1.5, root + melody[bar + 1], 0.065, "pluck");
      continue;
    }
    if (arrange) {
      arrange(note, at, low, root + melody[bar], second);
      continue;
    }
    const motif = melody[(bar * 3) % 8] + root;
    note(at + 0.5, 2.4, motif, 0.116, glass ? "pluck" : "wind");
    note(at + 2, 1.68, root + melody[(bar * 3 + 1) % 8], 0.09, "pluck");
    if (bar % 2 === 0)
      note(at + 3, 1.08, root + melody[(bar * 3 + 2) % 8], 0.078, "pluck");
    if (glass) note(at + 1.5, 2.2, motif + 12, 0.043, "pluck");
    if (!combat) continue;
    for (const pulse of [0, 1.5, 2, 3.5]) {
      note(at + pulse, 0.49, pulse === 0 ? 40 : 46, 0.19, "drum");
      note(at + pulse, 0.62, low + (pulse === 2 ? 7 : 0), 0.133, "pluck");
    }
    if (lava) {
      note(at + 1, 0.54, 36, 0.155, "drum");
      note(at + 1.04, 1.55, low + 31, 0.071, "pluck");
    }
  }
  return samples;
}

type Layer = {
  part: Part;
  source: AudioBufferSourceNode;
  gain: GainNode;
};
type Loop = {
  theme: Theme;
  layers: Layer[];
  volume: number;
  tension: Tension;
};
let playing: Loop | undefined;
const fading = new Set<Layer>();
// Solo la melodía completa queda en caché. Las dos capas rítmicas son
// breves de sintetizar y se liberan al salir de esa pelea.
const cache = new Map<Theme, AudioBuffer>();
function disconnect(layer: Layer) {
  layer.source.disconnect();
  layer.gain.disconnect();
  fading.delete(layer);
}
function stopLayer(layer: Layer) {
  layer.source.onended = null;
  try {
    layer.source.stop();
  } catch {
    // La creación del grupo puede haberse interrumpido antes de start().
  }
  disconnect(layer);
}
export function stopScore() {
  for (const layer of playing?.layers ?? []) stopLayer(layer);
  playing = undefined;
  for (const layer of fading) stopLayer(layer);
}

function makeLayer(ctx: AudioContext, theme: Theme, part: Part): Layer {
  let buffer = part === "theme" ? cache.get(theme) : undefined;
  if (!buffer) {
    const samples = renderScore(theme, part);
    buffer = ctx.createBuffer(1, samples.length, scoreRate);
    buffer.getChannelData(0).set(samples);
    if (part === "theme") cache.set(theme, buffer);
  }
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.value = 0;
  return { part, source, gain };
}

function mix(loop: Loop, at: number) {
  const { theme, volume, tension } = loop;
  const level = volume * (bossArrangement(theme) ? 0.52 : 0.34);
  const levels: Record<Part, number> = {
    theme: level * (tension === "critical" ? 0.85 : 1),
    pulse: tension === "steady" ? 0 : level,
    rush: tension === "critical" ? level : 0,
  };
  for (const { part, gain } of loop.layers) {
    gain.gain.setTargetAtTime(levels[part], at, 0.14);
  }
}

export function playScore(
  ctx: AudioContext,
  theme: Theme | undefined,
  volume: number,
  tension: Tension = "steady",
) {
  if (!theme || !volume) {
    stopScore();
    return false;
  }
  if (playing?.theme === theme) {
    if (playing.volume !== volume || playing.tension !== tension) {
      playing.volume = volume;
      playing.tension = tension;
      mix(playing, ctx.currentTime);
    }
    return true;
  }
  // El fundido entre escenas solo corresponde a la música de la partida.
  if (theme === "home" || playing?.theme === "home") stopScore();
  const layers: Layer[] = [];
  try {
    layers.push(makeLayer(ctx, theme, "theme"));
    if (isBattle(theme)) {
      layers.push(makeLayer(ctx, theme, "pulse"));
      layers.push(makeLayer(ctx, theme, "rush"));
    }
    // Un solo instante de Web Audio alinea también las capas inaudibles.
    // Las heridas y curaciones cambian la mezcla sin reiniciar el compás.
    const next = { theme, layers, volume, tension };
    const now = ctx.currentTime;
    const start = now + 0.025;
    for (const { source } of layers) source.start(start);
    mix(next, now);
    for (const layer of playing?.layers ?? []) {
      fading.add(layer);
      layer.source.onended = () => disconnect(layer);
      layer.gain.gain.setTargetAtTime(0, now, 0.14);
      layer.source.stop(now + 0.9);
    }
    playing = next;
    return true;
  } catch {
    for (const layer of layers) stopLayer(layer);
    return false;
  }
}
