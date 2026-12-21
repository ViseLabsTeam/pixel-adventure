import { Music, VolumeX } from "lucide-react";
import { useEffect, useState } from "react";
import { resumeAudio, tableSoundReady } from "./table-sound";
import { playScore, stopScore } from "./table-sound-music";

export function HomeMusic({
  enabled,
  volume,
  onChange,
}: {
  enabled: boolean;
  volume: number;
  onChange: (enabled: boolean) => void;
}) {
  const [audio, setAudio] = useState<AudioContext>();
  const audible = enabled && volume > 0;

  function activate() {
    // Una reanudación tardía solo actualiza este componente si sigue montado.
    void resumeAudio().then(setAudio);
  }

  useEffect(() => {
    if (audible && tableSoundReady()) activate();
  }, [audible]);

  useEffect(() => {
    if (!audible || audio) return;
    function interact(event: MouseEvent) {
      // Al elegir una partida o salir, evitamos iniciar un bucle fugaz.
      if (event.target instanceof Element && event.target.closest("button, a"))
        return;
      activate();
    }
    window.addEventListener("click", interact);
    return () => window.removeEventListener("click", interact);
  }, [audible, audio]);

  const playing = audible && !!audio;
  useEffect(() => {
    if (playing && !playScore(audio, "home", volume * 0.8)) setAudio(undefined);
  }, [playing, audio, volume]);
  useEffect(() => {
    if (playing) return stopScore;
  }, [playing]);

  const label = playing ? "Silenciar música" : "Activar música";
  return (
    <button
      className="home-music"
      type="button"
      disabled={!volume}
      title={!volume ? "Subí el volumen en Configuración" : label}
      onClick={() => {
        if (playing) onChange(false);
        else {
          activate();
          if (!enabled) onChange(true);
        }
      }}
    >
      {playing ? <Music size={16} /> : <VolumeX size={16} />}
      {volume ? label : "Volumen en cero"}
    </button>
  );
}
