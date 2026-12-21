import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Preferences } from "./shared";
import ranges from "../../../../assets/audio/generated/actions.json";

const preferences: Preferences = {
  cameraMode: "dynamic",
  sound: false,
  tableSound: true,
  homeMusic: true,
  volume: 0.6,
  reducedMotion: false,
  grid: true,
};

class FakeSource {
  loop = false;
  onended: (() => void) | null = null;
  buffer: unknown;
  starts = 0;
  startedAt?: number;
  stops = 0;
  connect() {}
  disconnect() {}
  segment?: [number, number];
  start(at: number, offset: number, duration: number) {
    this.startedAt = at;
    this.segment = [offset, duration];
    this.starts++;
  }
  stop() {
    this.stops++;
    this.onended?.();
  }
}

class FakeGain {
  gain = {
    value: 0,
    setValueAtTime(value: number) {
      this.value = value;
    },
    linearRampToValueAtTime(value: number) {
      this.value = value;
    },
    setTargetAtTime(value: number) {
      this.value = value;
    },
    cancelScheduledValues() {},
  };
  connect() {}
  disconnect() {}
}

class FakeAudioContext {
  currentTime = 0;
  static instances: FakeAudioContext[] = [];
  state = "suspended";
  destination = {};
  sources: FakeSource[] = [];
  gains: FakeGain[] = [];
  rejectResume = false;
  constructor() {
    FakeAudioContext.instances.push(this);
  }
  async resume() {
    if (this.rejectResume) throw new Error("blocked");
    this.state = "running";
  }
  async decodeAudioData() {
    return {};
  }
  createBuffer(_channels: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createGain() {
    const gain = new FakeGain();
    this.gains.push(gain);
    return gain;
  }
}

const fetchSound = vi.fn(async (_url: string) => ({
  ok: true,
  arrayBuffer: async () => new ArrayBuffer(8),
}));

beforeEach(() => {
  vi.resetModules();
  FakeAudioContext.instances = [];
  fetchSound.mockClear();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("fetch", fetchSound);
});

afterEach(() => vi.unstubAllGlobals());

describe("sonidos de acciones confirmadas en la mesa", () => {
  it("comparte el contexto con el inicio sin descargar efectos ni habilitar una mesa silenciada", async () => {
    const sound = await import("./table-sound");
    const { playScore, stopScore } = await import("./table-sound-music");
    sound.configureTableSounds({ ...preferences, tableSound: false });
    const audio = await sound.resumeAudio();
    if (!audio) throw new Error("No se pudo iniciar el audio");
    expect(audio.state).toBe("running");
    expect(await sound.resumeAudio()).toBe(audio);
    expect(await sound.unlockTableSound()).toBe(false);
    expect(fetchSound).not.toHaveBeenCalled();
    const ctx = FakeAudioContext.instances[0];
    expect(playScore(audio, "home", 0.4)).toBe(true);
    audio.onstatechange?.(new Event("statechange"));
    playScore(audio, "home", 0.2);
    expect(ctx.sources).toHaveLength(1);
    expect(ctx.sources[0].stops).toBe(0);
    expect(ctx.gains[0].gain.value).toBeCloseTo(0.2 * 0.34);
    playScore(audio, "wager", 0.2);
    expect(ctx.sources[0].stops).toBe(1);
    expect(ctx.sources).toHaveLength(4);
    playScore(audio, "home", 0.2);
    expect(ctx.sources.slice(1).map((s) => s.stops)).toEqual([1, 1, 1, 0]);
    stopScore();
  });

  it("descarta el desbloqueo pendiente al salir de la mesa", async () => {
    const sound = await import("./table-sound");
    const ready = sound.unlockTableSound();
    sound.stopTableSounds();
    expect(await ready).toBe(false);
    expect(fetchSound).not.toHaveBeenCalled();
  });

  it("las capas comparten el reloj de la partitura y cambian de intensidad sin reiniciar", async () => {
    const sound = await import("./table-sound");
    sound.configureTableSounds(preferences);
    sound.setTableTheme("ruins", "wounded");
    await sound.unlockTableSound();
    const audio = FakeAudioContext.instances[0];
    const levels = () => audio.gains.map((g) => g.gain.value);
    const level = preferences.volume * 0.34;
    expect(levels()).toEqual([level, level, 0]);
    expect(new Set(audio.sources.map((s) => s.startedAt)).size).toBe(1);
    audio.currentTime = 8;
    sound.setTableTheme("ruins", "critical");
    expect(levels()).toEqual([level * 0.85, level, level]);
    sound.configureTableSounds({
      ...preferences,
      volume: preferences.volume / 2,
    });
    expect(levels()).toEqual([(level * 0.85) / 2, level / 2, level / 2]);
    sound.setTableTheme("ruins", "steady");
    expect(levels()).toEqual([level / 2, 0, 0]);
    expect(audio.sources.map((s) => [s.starts, s.stops])).toEqual([
      [1, 0],
      [1, 0],
      [1, 0],
    ]);
    sound.setTableTheme("boss", "critical");
    expect(audio.sources.map((s) => s.stops)).toEqual([1, 1, 1, 0, 0, 0]);
    sound.configureTableSounds({ ...preferences, tableSound: false });
    expect(audio.sources.every((s) => s.stops === 1)).toBe(true);
    sound.configureTableSounds(preferences);
    expect(levels().slice(-3)).toEqual([
      0.52 * preferences.volume * 0.85,
      0.52 * preferences.volume,
      0.52 * preferences.volume,
    ]);
    sound.stopTableSounds();
    expect(audio.sources.every((s) => s.stops === 1)).toBe(true);
  });
  it("inicia la música solo tras desbloquear, cambia de tema sin apilar bucles y respeta el silencio", async () => {
    const sound = await import("./table-sound");
    sound.configureTableSounds(preferences);
    sound.setTableTheme("courtyard");
    expect(FakeAudioContext.instances).toHaveLength(0);
    await sound.unlockTableSound();
    const audio = FakeAudioContext.instances[0];
    expect(audio.sources[0].loop).toBe(true);
    sound.setTableTheme("courtyard");
    expect(audio.sources).toHaveLength(1);
    sound.setTableTheme("treasure");
    expect(audio.sources[0].stops).toBe(1);
    expect(audio.sources[1].loop).toBe(true);
    sound.configureTableSounds({ ...preferences, volume: 0 });
    expect(audio.sources[1].stops).toBe(1);
    sound.setTableTheme("boss");
    expect(audio.sources).toHaveLength(2);
  });
  it("carga los cuatro archivos originales y un solo banco de acciones", async () => {
    const sound = await import("./table-sound");
    expect(await sound.unlockTableSound()).toBe(true);
    await vi.waitFor(() => expect(fetchSound).toHaveBeenCalledTimes(5));
    const urls = fetchSound.mock.calls.map(([url]) => String(url));
    expect(new Set(urls).size).toBe(5);
    for (const name of [
      "damage",
      "equip",
      "unequip",
      "heal",
      "actions",
    ] as const)
      expect(urls.some((url) => url.endsWith(`${name}.wav`))).toBe(true);

    for (const kind of ["damage", "equip", "unequip", "heal"] as const)
      sound.playTableSound(kind, preferences);
    const audio = FakeAudioContext.instances[0];
    await vi.waitFor(() =>
      expect(
        audio.sources.reduce((total, source) => total + source.starts, 0),
      ).toBe(4),
    );
    expect(audio.gains.map((gain) => gain.gain.value)).toEqual([
      0.3, 0.3, 0.3, 0.3,
    ]);
    sound.stopTableSounds();
  });

  it("reutiliza el banco por segmento y limita las voces simultáneas", async () => {
    const sound = await import("./table-sound");
    await sound.unlockTableSound();
    const audio = FakeAudioContext.instances[0];
    const kinds = [
      "archerBasic",
      "warriorStep",
      "selene",
      "fountain",
      "loot",
      "turn",
    ] as const;
    for (const kind of kinds) sound.playTableSound(kind, preferences);
    await vi.waitFor(() => expect(audio.sources).toHaveLength(6));
    expect(audio.sources.map((s) => s.segment)).toEqual(
      kinds.map((k) => ranges[k]),
    );
    expect(audio.sources.map((s) => s.stops)).toEqual([1, 1, 0, 0, 0, 0]);
    expect(fetchSound).toHaveBeenCalledTimes(5);
    sound.stopTableSounds();
  });

  it("descarta acciones cuyo audio llega demasiado tarde", async () => {
    const sound = await import("./table-sound");
    await sound.unlockTableSound();
    const audio = FakeAudioContext.instances[0];
    sound.playTableSound("warriorStep", preferences);
    audio.currentTime = 1;
    sound.playTableSound("archerStep", preferences);
    await vi.waitFor(() => expect(audio.sources).toHaveLength(1));
    expect(audio.sources[0].segment).toEqual(ranges.archerStep);
  });

  it("no reproduce sin gesto, con mute o con volumen cero", async () => {
    const sound = await import("./table-sound");
    sound.playTableSound("damage", preferences);
    expect(FakeAudioContext.instances[0].sources).toHaveLength(0);
    await sound.unlockTableSound();
    sound.playTableSound("equip", { ...preferences, tableSound: false });
    sound.playTableSound("heal", { ...preferences, volume: 0 });
    await Promise.resolve();
    expect(FakeAudioContext.instances[0].sources).toHaveLength(0);
  });

  it("detiene una voz activa al silenciar la mesa", async () => {
    const sound = await import("./table-sound");
    await sound.unlockTableSound();
    sound.playTableSound("heal", preferences);
    const audio = FakeAudioContext.instances[0];
    await vi.waitFor(() => expect(audio.sources[0]?.starts).toBe(1));
    sound.configureTableSounds({ ...preferences, tableSound: false });
    expect(audio.sources[0].stops).toBe(1);
  });

  it("no reproduce una carga pendiente después de cerrar la mesa", async () => {
    let finishFetch!: (value: {
      ok: boolean;
      arrayBuffer: () => Promise<ArrayBuffer>;
    }) => void;
    fetchSound.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishFetch = resolve;
        }),
    );
    const sound = await import("./table-sound");
    sound.playTableSound("damage", preferences);
    const audio = FakeAudioContext.instances[0];
    audio.state = "running";
    sound.playTableSound("damage", preferences);
    sound.stopTableSounds();
    finishFetch({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    });
    await vi.waitFor(() => expect(fetchSound).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    await Promise.resolve();
    expect(audio.sources).toHaveLength(0);
  });

  it("tolera el bloqueo del navegador sin reproducir ni fallar", async () => {
    const sound = await import("./table-sound");
    sound.preloadTableSounds();
    FakeAudioContext.instances[0].rejectResume = true;
    await expect(sound.unlockTableSound()).resolves.toBe(false);
    expect(() => sound.playTableSound("damage", preferences)).not.toThrow();
    expect(FakeAudioContext.instances[0].sources).toHaveLength(0);
  });
});
