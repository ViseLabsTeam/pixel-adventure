import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const sampleRate = 22_050;
const output = resolve(import.meta.dirname, "../assets/audio/generated");
const clamp = (value) => Math.max(-1, Math.min(1, value));
const decay = (time, duration, power = 2) =>
  Math.pow(Math.max(0, 1 - time / duration), power);

function wave(duration, sound) {
  const count = Math.round(duration * sampleRate);
  const data = Buffer.alloc(44 + count * 2);
  data.write("RIFF", 0);
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(sampleRate, 24);
  data.writeUInt32LE(sampleRate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(count * 2, 40);
  for (let index = 0; index < count; index++) {
    const time = index / sampleRate;
    const fadeIn = Math.min(1, time / 0.004);
    data.writeInt16LE(
      Math.round(clamp(sound(time, duration, index) * fadeIn) * 32767),
      44 + index * 2,
    );
  }
  return data;
}

function noise(index, seed) {
  let value = Math.imul(index + seed, 1_664_525) + 1_013_904_223;
  value ^= value >>> 13;
  value = Math.imul(value, 1_274_126_177);
  return ((value >>> 0) / 0xffffffff) * 2 - 1;
}

const sounds = {
  damage: wave(0.28, (time, duration, index) => {
    const kick = Math.sin(2 * Math.PI * (185 * time - 175 * time * time));
    const crack = noise(index, 41) * decay(time, 0.11, 4);
    return (kick * 0.58 + crack * 0.38) * decay(time, duration, 2.8);
  }),
  equip: wave(0.48, (time, duration, index) => {
    const shimmer =
      Math.sin(2 * Math.PI * 660 * time) * 0.35 +
      Math.sin(2 * Math.PI * 990 * time) * 0.24 +
      Math.sin(2 * Math.PI * 1320 * time) * 0.14;
    const second =
      time < 0.105
        ? 0
        : Math.sin(2 * Math.PI * 880 * (time - 0.105)) *
          decay(time - 0.105, duration - 0.105, 1.8) *
          0.3;
    return (
      shimmer * decay(time, duration, 1.8) +
      second +
      noise(index, 73) * decay(time, 0.025, 3) * 0.07
    );
  }),
  unequip: wave(0.34, (time, duration, index) => {
    const slide = Math.sin(2 * Math.PI * (710 * time - 560 * time * time));
    const metallic = Math.sin(2 * Math.PI * 1140 * time) * 0.18;
    return (
      (slide * 0.54 + metallic) * decay(time, duration, 2.5) +
      noise(index, 109) * decay(time, 0.04, 4) * 0.15
    );
  }),
  heal: wave(0.72, (time, duration) => {
    const notes = [440, 554.37, 659.25, 880];
    let voice = 0;
    for (let index = 0; index < notes.length; index++) {
      const start = index * 0.12;
      if (time < start) continue;
      const local = time - start;
      voice +=
        Math.sin(2 * Math.PI * notes[index] * local) *
        Math.min(1, local / 0.018) *
        decay(local, duration - start, 2) *
        0.19;
    }
    return voice * decay(time, duration, 0.6);
  }),
};

await mkdir(output, { recursive: true });
for (const [name, data] of Object.entries(sounds))
  await writeFile(resolve(output, `${name}.wav`), data);

// Banco de efectos cortos. Las capas comparten una envolvente suave en ambos
// extremos para poder cortar los segmentos sin clics en Web Audio.
const bank = [];
const offsets = {};
let cursor = 0;
function cue(name, ...layers) {
  const duration = Math.max(...layers.map((l) => l.at + l.length));
  const pcm = wave(duration, (time) => {
    let sample = 0;
    for (const layer of layers) {
      const t = time - layer.at;
      if (t < 0 || t >= layer.length) continue;
      const u = t / layer.length;
      sample +=
        layer.voice(t, u) *
        Math.min(1, t / layer.attack) *
        Math.pow(1 - u, layer.fade);
    }
    return 0.74 * Math.tanh(sample);
  }).subarray(44);
  offsets[name] = [cursor / sampleRate, pcm.length / 2 / sampleRate];
  bank.push(pcm);
  cursor += pcm.length / 2;
}
const tau = 2 * Math.PI;
function tone(
  at,
  length,
  start,
  end,
  level,
  harmonic = 2,
  attack = 0.004,
  fade = 2,
) {
  return {
    at,
    length,
    attack,
    fade,
    voice(t, u) {
      const phase = tau * t * (start + ((end - start) * u) / 2);
      return (
        level * (Math.sin(phase) + 0.28 * (1 - u) * Math.sin(phase * harmonic))
      );
    },
  };
}
function air(at, length, rate, level, attack = 0.01) {
  const seed = Math.floor(300 * at + rate);
  return {
    at,
    length,
    attack,
    fade: 1.6,
    voice(t, u) {
      // Ruido interpolado. El ancho de banda baja al extinguirse la ráfaga.
      const pos = t * rate * (1 - u * 0.32),
        i = Math.floor(pos),
        mix = pos - i;
      return level * (noise(i, seed) * (1 - mix) + noise(i + 1, seed) * mix);
    },
  };
}
const bell = (at, hz, length = 0.48, level = 0.31) =>
  tone(at, length, hz, hz * 0.997, level, 2.71, 0.007, 1.65);
const thump = (at, hz, level = 0.5) =>
  tone(at, 0.21, hz, 44, level, 1.53, 0.003, 3.4);
const click = (at, hz) => [
  tone(at, 0.072, hz, hz * 0.64, 0.39, 3.2),
  air(at, 0.046, 11200, 0.24, 0.003),
];
const slash = (at, hz) => [
  air(at, 0.31, 4500, 0.59, 0.081),
  tone(at + 0.04, 0.21, hz, hz * 0.24, 0.32, 1.67, 0.05),
  bell(at + 0.115, hz * 2, 0.33, 0.15),
];
const ripple = (at, hz) => [
  tone(at, 0.21, hz, hz * 2.3, 0.36, 2, 0.025),
  tone(at + 0.09, 0.19, hz * 1.6, hz * 3, 0.24, 2, 0.02),
];
const rumble = (at) => [
  thump(at, 137, 0.82),
  air(at, 0.64, 570, 0.9),
  air(at + 0.045, 0.38, 7900, 0.27),
];
const flame = (at) => [
  air(at, 0.7, 820, 0.76, 0.12),
  air(at + 0.085, 0.55, 2900, 0.46, 0.09),
  ...Array.from({ length: 6 }, (_, i) =>
    air(at + 0.14 + i * 0.073, 0.056, 7500, 0.38, 0.002),
  ),
];
const notes = (frequencies, step = 0.1, length = 0.47, level = 0.27) =>
  frequencies.map((hz, i) => bell(i * step, hz, length, level));
const draw = (hz) => [
  tone(0, 0.62, hz, hz * 1.8, 0.27, 2, 0.2, 1),
  air(0, 0.48, 1360, 0.38, 0.16),
];
const bow = (at, hz) => [
  tone(at, 0.18, hz, hz * 0.44, 0.57, 2.1),
  tone(at, 0.28, hz * 2, hz * 0.64, 0.22),
  air(at, 0.27, 8200, 0.48, 0.028),
];

// Un paso representa el contacto del talón y del resto de la bota.
cue(
  "paladinStep",
  thump(0, 160),
  air(0.01, 0.13, 1600, 0.38),
  bell(0.046, 889, 0.26, 0.13),
  bell(0.067, 1319, 0.19, 0.12),
);
cue(
  "warriorStep",
  thump(0, 118, 0.79),
  air(0.013, 0.19, 960, 0.65),
  ...click(0.058, 348),
  bell(0.07, 588, 0.18, 0.11),
);
cue(
  "archerStep",
  air(0, 0.115, 5100, 0.46),
  thump(0.01, 226, 0.29),
  air(0.052, 0.19, 2300, 0.29, 0.04),
);
cue(
  "mageStep",
  air(0, 0.22, 1800, 0.45, 0.034),
  thump(0.012, 173, 0.28),
  bell(0.07, 1160, 0.31, 0.096),
  bell(0.09, 1590, 0.31, 0.06),
);
cue(
  "march",
  thump(0, 125, 0.32),
  air(0.01, 0.21, 1500, 0.37),
  air(0.15, 0.17, 800, 0.49),
);
cue(
  "glide",
  air(0, 0.5, 1140, 0.59, 0.1),
  tone(0, 0.42, 254, 617, 0.25, 1.51, 0.084),
);

cue(
  "paladinBasic",
  thump(0.074, 210, 0.68),
  ...slash(0, 358),
  bell(0.08, 841, 0.47),
);
cue("paladinSpecial", ...notes([330, 494, 659, 988], 0.11, 0.83), ...draw(164));
cue(
  "paladinUltimate",
  ...rumble(0),
  ...notes([196, 294, 392, 587, 784], 0.078, 1.08, 0.28),
  ...rumble(0.37),
);
cue("warriorBasic", ...slash(0, 458), ...slash(0.28, 590), ...slash(0.6, 366));
cue(
  "warriorSpecial",
  ...slash(0, 489),
  ...flame(0.1),
  ...slash(0.36, 323),
  ...slash(0.72, 536),
);
cue(
  "warriorUltimate",
  ...rumble(0),
  ...flame(0.04),
  ...rumble(0.43),
  ...flame(0.44),
);
cue("archerBasic", ...bow(0, 618), air(0.08, 0.31, 2300, 0.42, 0.049));
cue("archerSpecial", ...bow(0, 512), ...bow(0.138, 647), ...bow(0.276, 746));
cue(
  "archerUltimate",
  ...bow(0, 438),
  tone(0.05, 0.57, 1230, 241, 0.37, 2.04, 0.081),
  ...notes([1175, 1568, 1976], 0.074, 0.69, 0.135),
  air(0.04, 0.63, 3280, 0.66, 0.09),
);
cue("mageBasic", ...flame(0), tone(0.015, 0.47, 193, 89, 0.42, 2, 0.06));
cue(
  "mageSpecial",
  ...notes([1046, 1568, 2093, 1975, 1397], 0.046, 0.68, 0.19),
  air(0.11, 0.52, 9500, 0.29, 0.028),
);
cue(
  "mageUltimate",
  ...rumble(0.18),
  ...Array.from({ length: 6 }, (_, i) => [
    air(i * 0.085, 0.095, 16500, 0.81, 0.002),
    tone(i * 0.085, 0.12, 545 + i * 65, 70, 0.53, 3.5),
  ]).flat(),
);
cue("steelDraw", ...draw(206), tone(0.07, 0.53, 774, 995, 0.17, 2.21, 0.15));
cue("bowDraw", ...draw(118), ...click(0.12, 370), ...click(0.26, 438));
cue("spellDraw", ...draw(329), ...notes([660, 988, 1320], 0.095, 0.61, 0.13));
cue("goblin", ...slash(0, 794));
cue("goblin-archer", ...bow(0, 372));
cue("snake", air(0, 0.39, 10300, 0.64, 0.09), ...click(0.24, 443));
cue("sentinel", ...rumble(0), bell(0.02, 301, 0.64), bell(0.05, 619, 0.51));
cue("wisp", ...ripple(0, 416), tone(0.05, 0.53, 818, 224, 0.17, 1.45));
cue(
  "final-boss",
  ...rumble(0),
  tone(0.015, 0.81, 164, 49, 0.52, 1.26),
  bell(0.021, 450, 0.64),
);
cue(
  "moon-specter",
  ...slash(0.04, 667),
  tone(0, 0.42, 440, 946, 0.19, 1.49, 0.05),
);
cue(
  "crystal-guardian",
  ...rumble(0.04),
  ...notes([776, 1035, 1552], 0.032, 0.62, 0.24),
);
cue(
  "abyss-siren",
  tone(0, 0.71, 880, 494, 0.28, 1.5, 0.06),
  tone(0.05, 0.65, 665, 339, 0.23, 1.5, 0.07),
  ...ripple(0.15, 270),
);
cue(
  "cursed-willow",
  ...click(0, 273),
  ...click(0.081, 461),
  air(0, 0.45, 1610, 0.69),
  thump(0.17, 131),
);
cue(
  "selene",
  ...notes([392, 466, 587, 880, 1175], 0.061, 0.76, 0.24),
  ...rumble(0.27),
);

cue(
  "critical",
  ...rumble(0),
  bell(0.038, 1175, 0.36),
  bell(0.062, 1568, 0.35, 0.14),
);
cue(
  "dodge",
  air(0, 0.3, 4230, 0.59, 0.078),
  tone(0.01, 0.27, 579, 119, 0.17, 2, 0.047),
);
cue("miss", air(0, 0.37, 1630, 0.51, 0.12));
cue("counter", ...click(0, 820), ...slash(0.067, 470));
cue("guard", thump(0.01, 147), bell(0.02, 489, 0.43), bell(0.03, 741, 0.48));
cue(
  "ailment",
  tone(0, 0.29, 258, 88, 0.33, 1.33),
  air(0.021, 0.22, 2290, 0.39),
);
cue("reaction", ...ripple(0, 615), air(0.06, 0.34, 7000, 0.39));
cue(
  "pull",
  tone(0, 0.35, 257, 693, 0.27, 1.5, 0.03),
  air(0.02, 0.36, 1400, 0.36, 0.04),
);
cue(
  "fall",
  thump(0, 134),
  tone(0, 0.62, 214, 72, 0.41, 1.5),
  air(0.06, 0.41, 727, 0.49),
);
for (const [name, hz, beats] of [
  ["d6", 536, 5],
  ["d20", 741, 8],
]) {
  cue(
    name,
    ...Array.from({ length: beats }, (_, i) =>
      click(i * 0.057 + i * i * 0.008, hz * (1 + 0.21 * Math.sin(i * 7))),
    ).flat(),
  );
}
cue(
  "fountain",
  ...ripple(0, 278),
  ...ripple(0.164, 418),
  ...notes([659, 988], 0.24, 0.72, 0.19),
);
cue("lotus", air(0, 0.31, 5400, 0.4, 0.08), ...ripple(0.12, 588));
cue("discard", air(0, 0.27, 1470, 0.55), thump(0.12, 225));
cue(
  "chest",
  ...click(0, 462),
  ...click(0.08, 609),
  tone(0.1, 0.36, 137, 335, 0.43, 3.23),
  air(0.09, 0.49, 11050, 0.61, 0.19),
);
cue("loot", ...click(0, 641), ...notes([988, 1319, 1568], 0.082, 0.42));
cue(
  "open",
  ...click(0, 528),
  thump(0.046, 168),
  ...notes([523, 659, 784, 1047], 0.08, 0.54),
);
cue("obelisk", ...ripple(0, 212), ...notes([294, 440, 587, 880], 0.08, 0.59));
cue("buff", ...ripple(0, 308), ...notes([494, 740, 988], 0.098, 0.44));
cue(
  "cleanse",
  air(0, 0.47, 4800, 0.36, 0.12),
  ...notes([1047, 784, 1319], 0.1, 0.66),
);
cue("revive", ...notes([330, 415, 494, 659, 830, 988], 0.116, 0.89));
cue("pillar", ...rumble(0), bell(0.08, 369, 0.79), bell(0.19, 739, 0.7));
cue(
  "boss",
  tone(0, 1.36, 115, 76, 0.57, 1.5, 0.06),
  ...notes([220, 208, 147], 0.26, 0.95, 0.31),
  ...rumble(0.54),
);
cue("phase", ...notes([988, 740, 587, 494], 0.168, 0.85), ...rumble(0.31));
cue("alarm", ...notes([330, 466, 330], 0.115, 0.46), thump(0.097, 153));
cue("calm", ...notes([494, 392], 0.17, 0.54, 0.18));
cue("xp", ...notes([932, 1245], 0.05, 0.28, 0.14));
cue("level", ...notes([392, 494, 587, 784, 988], 0.085, 0.64));
cue("talent", ...notes([698, 880, 1047, 1397], 0.083, 0.6, 0.22));
cue(
  "gate",
  tone(0, 0.92, 111, 193, 0.41, 2.17, 0.12),
  air(0, 0.88, 940, 0.68, 0.17),
  bell(0.34, 660, 0.66),
);
cue("stage", ...notes([294, 440, 523, 587, 880], 0.16, 0.84));
cue(
  "treasure",
  ...notes([392, 587, 784, 988, 1175], 0.136, 0.79),
  ...click(0.05, 708),
);
cue("ready", ...notes([587, 784], 0.082, 0.29, 0.17));
cue("turn", ...notes([440, 554], 0.08, 0.33, 0.12));
cue(
  "win",
  ...notes([392, 523, 659, 784, 659, 1047], 0.17, 1.04),
  bell(0.85, 523, 1.11),
);
cue(
  "loss",
  ...notes([294, 277, 220, 147], 0.255, 1.12),
  tone(0.2, 1.56, 166, 116, 0.29, 1.5, 0.07),
);
// La fragua. El fondo de viento y rescoldos se mezcla en la partitura.
cue("ash-miner", ...slash(0, 310), bell(0.19, 683), thump(0.17, 135));
cue("lava-imp", ...flame(0), tone(0.03, 0.29, 740, 84, 0.35, 1.5));
cue("iron-warden", thump(0.01, 220), ...click(0.15, 410), ...rumble(0.19));
cue("ember-smith", bell(0, 1180), bell(0.16, 740), ...flame(0.19));
cue(
  "varkhul",
  ...slash(0, 158),
  ...rumble(0.12),
  ...flame(0.27),
  bell(0.24, 303, 0.96),
);
cue(
  "crown-call",
  ...rumble(0),
  ...notes([147, 220, 233, 147], 0.22, 1.43, 0.38),
);
cue(
  "tide-call",
  ...ripple(0, 315),
  ...notes([554, 830, 880, 659, 554], 0.21, 1.54, 0.34),
);
cue(
  "anvil-call",
  ...flame(0),
  ...rumble(0.1),
  bell(0.3, 329, 1.68),
  bell(0.7, 155, 1.6),
);
// Rozar hojas y hacer crujir madera, con un trino del cristal de Elyra.
cue(
  "druidStep",
  thump(0, 208, 0.27),
  air(0.02, 0.2, 5900, 0.24),
  air(0.09, 0.12, 4300, 0.22),
);
cue(
  "druidBasic",
  ...click(0, 510),
  air(0.025, 0.29, 3000, 0.38),
  ...ripple(0.07, 526),
);
cue(
  "druidSpecial",
  ...rumble(0),
  ...[0.03, 0.11, 0.21, 0.34].flatMap((at, i) => click(at, 260 + i * 67)),
  tone(0.18, 0.59, 122, 354, 0.3),
);
cue(
  "druidUltimate",
  air(0, 1.16, 3800, 0.31, 0.37),
  ...notes([392, 494, 587, 784, 987], 0.113, 0.99, 0.28),
  ...ripple(0.37, 492),
);
// Cuerdas pulsadas en sucesión. Las parciales altas se apagan primero.
const strum = (at, pitches, gap, sustain) =>
  pitches.flatMap((hz, i) => {
    const start = at + i * gap;
    return [
      air(start, 0.029, 7200, 0.14, 0.002),
      tone(start, sustain, hz * 1.003, hz, 0.31, 2, 0.002, 3),
      tone(start, sustain * 0.5, hz * 3, hz * 2.99, 0.09, 1.66, 0.002, 4),
    ];
  });
cue(
  "bardStep",
  thump(0, 179, 0.36),
  bell(0.026, 1568, 0.12, 0.11),
  bell(0.08, 1976, 0.13, 0.08),
);
cue("bardBasic", ...strum(0, [294, 440, 587], 0.026, 0.66));
cue(
  "bardSpecial",
  ...strum(0, [196, 294, 392, 494], 0.045, 0.75),
  ...strum(0.37, [220, 330, 440, 554], 0.034, 0.85),
);
cue(
  "bardUltimate",
  ...strum(0, [147, 220, 294, 370, 440], 0.034, 0.92),
  ...strum(0.3, [587, 440, 370, 294, 220], 0.025, 1.06),
  ...rumble(0.46),
  bell(0.52, 880, 1.01),
);
// El candado repiquetea cada vez más rápido. El rugido y las dos salidas
// se disparan por separado para seguir los fotogramas de la mesa.
cue(
  "mimicWake",
  ...[0, 0.29, 0.49, 0.64, 0.74].flatMap((t, i) => [
    ...click(t, 360 + i * 46),
    thump(t + 0.025, 167, 0.42),
    bell(t + 0.015, 998 - i * 53, 0.12, 0.15),
  ]),
  tone(0.25, 1.05, 83, 190, 0.63, 2.96, 0.32, 0.85),
  tone(0.43, 0.87, 116, 223, 0.46, 3.91, 0.2, 0.72),
  air(0.59, 0.79, 1270, 0.68, 0.28),
);
cue(
  "mimicSnap",
  thump(0, 244, 0.9),
  ...click(0, 701),
  ...click(0.035, 389),
  air(0.006, 0.21, 5600, 0.82, 0.002),
  tone(0.032, 0.36, 159, 42, 0.76, 2.4),
);
cue(
  "mimicBite",
  ...rumble(0),
  tone(0, 0.58, 216, 53, 0.52, 1.52),
  tone(0.095, 0.72, 201, 59, 0.38, 3.1),
  air(0.09, 0.52, 1650, 0.43),
  ...[311, 247, 147].map((hz, i) =>
    tone(0.21 + i * 0.16, 0.5, hz, hz - 12, 0.25, 2.5),
  ),
);
cue(
  "mimicWin",
  ...strum(0, [196, 294, 392, 494], 0.035, 1.26),
  ...notes([587, 784, 988, 1175, 1568], 0.104, 0.93, 0.29),
  bell(0.51, 1976, 1.03, 0.16),
  bell(0.56, 2349, 1.16, 0.17),
  air(0.025, 0.64, 6800, 0.16, 0.11),
);
// Un solo impacto. La herrería dispara la misma resonancia en cada golpe.
cue(
  "anvil",
  thump(0, 285, 0.98),
  air(0, 0.058, 10500, 0.91, 0.001),
  tone(0, 0.15, 614, 584, 0.54, 2.24, 0.001),
  tone(0, 0.43, 1254, 1252, 0.46, 2.35, 0.001, 1.9),
  tone(0.002, 0.53, 1842, 1841, 0.28, 1.78, 0.001),
  tone(0.003, 0.31, 2997, 2996, 0.24, 1.32, 0.001),
  tone(0.003, 0.29, 3011, 3010, 0.16, 1.57, 0.001),
);
// Pasos de tela y hueso. Las voces desafinadas suben antes de la descarga.
const choir = (at, hz, length) =>
  [0.994, 1.006, 1.5, 2].map((ratio, i) =>
    tone(
      at + i * 0.027,
      length,
      hz * 0.7 * ratio,
      hz * ratio,
      0.22 - i * 0.027,
      1.7,
      0.09,
      2,
    ),
  );
cue(
  "necromancerStep",
  thump(0, 134, 0.32),
  air(0.01, 0.16, 900, 0.16),
  ...click(0.068, 640),
);
cue(
  "necromancerBasic",
  air(0, 0.16, 3600, 0.27),
  tone(0, 0.41, 930, 148, 0.38, 2),
  bell(0.12, 415, 0.47, 0.15),
);
cue(
  "necromancerSpecial",
  ...choir(0, 196, 0.83),
  ...click(0.11, 488),
  ...click(0.18, 610),
  bell(0.32, 831, 0.61, 0.19),
);
cue(
  "necromancerUltimate",
  ...choir(0, 123, 1.36),
  ...choir(0.22, 185, 1.12),
  ...rumble(0.46),
  bell(0.62, 740, 1, 0.18),
  bell(0.79, 987, 0.75, 0.14),
);
cue(
  "spiritStrike",
  air(0, 0.24, 2200, 0.24),
  tone(0.025, 0.28, 739, 329, 0.29, 1.55),
  thump(0.16, 137, 0.34),
);
cue("spiritTithe", bell(0, 494, 0.36, 0.17), bell(0.09, 740, 0.44, 0.18));
const atlas = wave(cursor / sampleRate, () => 0);
Buffer.concat(bank).copy(atlas, 44);
await writeFile(resolve(output, "actions.wav"), atlas);
await writeFile(
  resolve(output, "actions.json"),
  JSON.stringify(offsets, null, 2) + "\n",
);
