import type { GameView } from "@umbral/protocol";

// Partituras propias. Cada escenario conserva su motivo al entrar en combate.
const scores = {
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
    melody: [24, 19, 20, 16, 13, 19, 17, 12],
  },
  undertow: {
    root: 46,
    bpm: 148,
    bass: [0, 1, 3, 1, -4, -2, 1, -5],
    melody: [31, 24, 27, 25, 20, 19, 24, 13],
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
    melody: [12, 13, 18, 19, 25, 19, 20, 13],
  },
  inferno: {
    root: 41,
    bpm: 154,
    bass: [0, 1, -1, 3, 0, 6, 1, 5],
    melody: [24, 25, 18, 19, 13, 24, 20, 15],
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
    melody: [19, 24, 25, 22, 20, 19, 15, 13],
  },
  boss: {
    root: 45,
    bpm: 132,
    bass: [0, 1, 0, -2, 0, 3, 1, -5],
    melody: [12, 19, 20, 19, 13, 17, 16, 12],
  },
  treasure: {
    root: 55,
    bpm: 92,
    bass: [0, 4, -3, 5, 0, 4, -3, 2],
    melody: [16, 19, 24, 26, 23, 19, 14, 16],
  },
};
export type Theme = keyof typeof scores;

export function tableTheme(game: GameView): Theme | undefined {
  if (game.status !== "ACTIVE" || game.paused) return;
  if (game.dungeon?.treasure) return "treasure";
  const lunar = game.stage === 2;
  if (game.dungeon) {
    if (game.dungeon.room === 3) {
      if ((game.bossIntroUntil ?? 0) > game.serverNow) return "omen";
      const boss = game.enemies.find((e) =>
        ["final-boss", "selene", "varkhul"].includes(e.archetypeId),
      );
      const second = boss && boss.hp > 0 && boss.hp * 2 <= boss.maxHp;
      if (game.stage === 3) return second ? "inferno" : "obsidian";
      if (lunar) return second ? "undertow" : "eclipse";
      return second ? "siege" : "boss";
    }
    if (game.stage === 3) return game.dungeon.room === 2 ? "foundry" : "mines";
    if (game.dungeon.room === 2) return lunar ? "depths" : "ramparts";
    return lunar ? "tide" : "ruins";
  }
  if (game.encounterMode !== "COMBAT") return lunar ? "sanctuary" : "courtyard";
  if (
    game.enemies.some(
      (e) =>
        e.hp > 0 &&
        e.vision?.state === "alert" &&
        (e.archetypeId === "selene" || e.archetypeId === "final-boss"),
    )
  )
    return lunar ? "eclipse" : "boss";
  return lunar ? "tide" : "ruins";
}

export const scoreRate = 16000;
const sine = Float32Array.from({ length: 4096 }, (_, i) =>
  Math.sin((i * Math.PI) / 2048),
);

// Ocho compases. Las colas que cruzan el último pulso se mezclan en el
// primero. Un único buffer en bucle mantiene el tempo aun con la pestaña oculta.
export function renderScore(theme: Theme) {
  const { bpm, root, bass, melody } = scores[theme];
  const beat = (scoreRate * 60) / bpm;
  const samples = new Float32Array(Math.round(32 * beat));
  const combat = !["omen", "treasure", "sanctuary", "courtyard"].includes(
    theme,
  );
  const glass = [
    "treasure",
    "sanctuary",
    "tide",
    "depths",
    "eclipse",
    "undertow",
  ].includes(theme);
  const lava = ["mines", "foundry", "obsidian", "inferno"].includes(theme);
  const second = ["siege", "undertow", "inferno"].includes(theme);
  // Viento en el patio, oleaje en el santuario y rescoldos en la fragua.
  // El ruido filtrado vuelve a cero en ambos extremos del compás completo.
  let seed = 917,
    breeze = 0,
    crackle = 0;
  for (let i = 0; i < samples.length; i++) {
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
    voice: "bass" | "wind" | "pluck" | "drum",
  ) {
    const index = Math.round(at * beat);
    const count = Math.floor(beat * length);
    const stride = (440 * 2 ** ((key - 69) / 12) * 4096) / scoreRate;
    const attack = voice === "wind" ? 0.14 : voice === "bass" ? 0.056 : 0.008;
    const partial = voice === "pluck" && glass ? 3.01 : 2;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const envelope = Math.min(1, i / (attack * scoreRate)) * (1 - t);
      const phase = i * stride * (voice === "drum" ? 1.6 - 0.75 * t : 1);
      const value =
        sine[phase & 4095] +
        0.21 * sine[(phase * partial) & 4095] +
        (voice === "pluck" ? 0.16 * sine[(phase * 4.01) & 4095] : 0);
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
    note(at, 4.45, low - 12, 0.15, "bass");
    note(at + 0.04, 3.78, low + 7, 0.058, "wind");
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
    if (second) {
      for (const off of [0.75, 1.25, 2.75, 3.25])
        note(at + off, 0.34, low + (off < 2 ? 12 : 19), 0.104, "pluck");
    }
    if (
      second ||
      theme === "obsidian" ||
      theme === "boss" ||
      theme === "eclipse"
    ) {
      note(at + 1, 0.44, low + 12, 0.11, "pluck");
      note(at + 3, 0.47, low + 13, 0.11, "pluck");
    }
  }
  return samples;
}

type Loop = { theme: Theme; source: AudioBufferSourceNode; gain: GainNode };
let playing: Loop | undefined;
const fading = new Set<Loop>();
const cache = new Map<Theme, AudioBuffer>();
function disconnect(loop: Loop) {
  loop.source.disconnect();
  loop.gain.disconnect();
  fading.delete(loop);
}
export function stopScore() {
  if (playing) fading.add(playing);
  playing = undefined;
  for (const loop of fading) {
    loop.source.onended = null;
    loop.source.stop();
    disconnect(loop);
  }
}
export function playScore(
  ctx: AudioContext,
  theme: Theme | undefined,
  volume: number,
) {
  if (!theme || !volume) return stopScore();
  if (playing?.theme === theme) {
    playing.gain.gain.setTargetAtTime(volume * 0.34, ctx.currentTime, 0.08);
    return;
  }
  try {
    let buffer = cache.get(theme);
    if (!buffer) {
      const samples = renderScore(theme);
      buffer = ctx.createBuffer(1, samples.length, scoreRate);
      buffer.getChannelData(0).set(samples);
      cache.set(theme, buffer);
    }
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(volume * 0.34, now + 0.65);
    source.start();
    const old = playing;
    playing = { theme, source, gain };
    if (old) {
      fading.add(old);
      old.source.onended = () => disconnect(old);
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setTargetAtTime(0, now, 0.16);
      old.source.stop(now + 0.72);
    }
  } catch {
    // La reproducción es opcional incluso si el navegador rechaza el buffer.
  }
}
