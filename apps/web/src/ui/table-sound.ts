import type { Preferences } from "./shared";
import {
  playScore,
  stopScore,
  type Theme,
  type Tension,
} from "./table-sound-music";
import ranges from "../../../../assets/audio/generated/actions.json";

type Individual = "damage" | "equip" | "unequip" | "heal";
type Bank = Individual | "actions";
export type TableSoundKind = Individual | keyof typeof ranges;

const urls: Record<Bank, string> = {
  damage: new URL(
    "../../../../assets/audio/generated/damage.wav",
    import.meta.url,
  ).href,
  equip: new URL(
    "../../../../assets/audio/generated/equip.wav",
    import.meta.url,
  ).href,
  unequip: new URL(
    "../../../../assets/audio/generated/unequip.wav",
    import.meta.url,
  ).href,
  heal: new URL("../../../../assets/audio/generated/heal.wav", import.meta.url)
    .href,
  actions: new URL(
    "../../../../assets/audio/generated/actions.wav",
    import.meta.url,
  ).href,
};

const kinds = Object.keys(urls) as Bank[];
const maxVoices = 4;
let context: AudioContext | undefined;
let enabled = true;
let volume = 0.3;
let playbackGeneration = 0;
let theme: Theme | undefined;
let tension: Tension = "steady";
const buffers = new Map<Bank, Promise<AudioBuffer | null>>();
const voices = new Map<AudioBufferSourceNode, GainNode>();

function audioContext(): AudioContext | undefined {
  if (context && context.state !== "closed") return context;
  try {
    const audio = new AudioContext();
    context = audio;
    audio.onstatechange = () => {
      if (context !== audio) return;
      if (audio.state === "running" && theme) syncTheme();
      if (audio.state === "closed") silence();
    };
  } catch {
    return undefined;
  }
  return context;
}

function loadBuffer(kind: Bank, audio: AudioContext) {
  const prior = buffers.get(kind);
  if (prior) return prior;
  const loading = fetch(urls[kind])
    .then((response) => {
      if (!response.ok) throw new Error("Sound file unavailable");
      return response.arrayBuffer();
    })
    .then((data) => audio.decodeAudioData(data))
    .catch(() => {
      buffers.delete(kind);
      return null;
    });
  buffers.set(kind, loading);
  return loading;
}

export function preloadTableSounds() {
  if (!enabled || volume === 0) return;
  const audio = audioContext();
  if (!audio) return;
  syncTheme();
  for (const kind of kinds) void loadBuffer(kind, audio);
}

export function tableSoundReady() {
  return context?.state === "running";
}
export function setTableTheme(
  next: Theme | undefined,
  intensity: Tension = "steady",
) {
  theme = next;
  tension = intensity;
  syncTheme();
}

function syncTheme() {
  if (!enabled || !volume || !theme) return stopScore();
  if (context?.state === "running") playScore(context, theme, volume, tension);
}

// El inicio comparte el contexto, sin cargar el banco de efectos de la mesa.
export async function resumeAudio() {
  const audio = audioContext();
  if (!audio) return;
  try {
    await audio.resume();
  } catch {
    return;
  }
  if (audio.state === "running") return audio;
}

export async function unlockTableSound() {
  if (!enabled || !volume) return false;
  const generation = playbackGeneration;
  if (!(await resumeAudio()) || generation !== playbackGeneration) return false;
  preloadTableSounds();
  return true;
}

export function stopTableSounds() {
  theme = undefined;
  tension = "steady";
  silence();
}

// El silencio temporal conserva el tema solicitado, salir de la mesa lo olvida.
function silence() {
  playbackGeneration++;
  stopScore();
  for (const [source, gain] of voices) {
    source.onended = null;
    try {
      source.stop();
    } catch {
      // A completed sound needs no further action.
    }
    source.disconnect();
    gain.disconnect();
  }
  voices.clear();
}

export function configureTableSounds(preferences: Preferences) {
  enabled = preferences.tableSound;
  volume = Number.isFinite(preferences.volume)
    ? Math.max(0, Math.min(1, preferences.volume))
    : 0;
  if (!enabled || volume === 0) return silence();
  syncTheme();
  for (const gain of voices.values()) gain.gain.value = volume * 0.5;
}

function inAtlas(kind: TableSoundKind): kind is keyof typeof ranges {
  return Object.hasOwn(ranges, kind);
}

export function playTableSound(
  kind: TableSoundKind,
  preferences: Preferences,
): void {
  configureTableSounds(preferences);
  if (!enabled || volume === 0) return;
  const audio = audioContext();
  if (!audio || audio.state !== "running") return;
  const generation = playbackGeneration;
  const at = audio.currentTime;
  const bank = inAtlas(kind) ? "actions" : kind;
  void loadBuffer(bank, audio).then((buffer) => {
    if (
      !buffer ||
      generation !== playbackGeneration ||
      !enabled ||
      volume === 0 ||
      audio.currentTime - at > 0.35 ||
      audio.state !== "running"
    )
      return;
    try {
      if (voices.size >= maxVoices) {
        const oldest = voices.keys().next().value;
        if (oldest) {
          voices.delete(oldest);
          oldest.stop();
        }
      }
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      source.buffer = buffer;
      gain.gain.value = volume * 0.5;
      source.connect(gain);
      gain.connect(audio.destination);
      voices.set(source, gain);
      source.onended = () => {
        voices.delete(source);
        source.disconnect();
        gain.disconnect();
      };
      if (inAtlas(kind)) {
        const [offset, duration] = ranges[kind];
        source.start(at, offset, duration);
      } else source.start(at);
    } catch {
      // Audio is cosmetic and never blocks a confirmed game event.
    }
  });
}
