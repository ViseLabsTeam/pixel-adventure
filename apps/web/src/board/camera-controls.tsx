import { classes } from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { Camera, LocateFixed, Map, Minus, Plus } from "lucide-react";
import { cameraModes, type CameraMode } from "../ui/shared";

export type EdgeMarker = {
  id: string;
  seat?: number;
  name: string;
  classId: GameView["players"][number]["classId"];
  x: number;
  y: number;
  angle: number;
};

type CameraProps = {
  mode: CameraMode;
  view: "auto" | "manual" | "overview";
  onZoom: (factor: number) => void;
  onCenter: () => void;
  onOverview: () => void;
  markers: EdgeMarker[];
};

const directions = [
  "derecha",
  "abajo a la derecha",
  "abajo",
  "abajo a la izquierda",
  "izquierda",
  "arriba a la izquierda",
  "arriba",
  "arriba a la derecha",
];
const zoomStep = 1.2;

export function CameraControls({
  mode,
  view,
  onZoom,
  onCenter,
  onOverview,
  markers,
}: CameraProps) {
  const label =
    view === "overview"
      ? "Mapa completo"
      : view === "manual"
        ? "Manual"
        : cameraModes[mode].name;
  return (
    <>
      {markers.map(({ id, name, classId, x, y, angle, seat }) => {
        const direction =
          directions[((Math.round((angle * 4) / Math.PI) % 8) + 8) % 8];
        return (
          <div
            key={id}
            className="camera-marker"
            data-testid="camera-marker"
            data-player-id={id}
            role="img"
            aria-label={`${name} fuera de campo, ${direction}`}
            style={{ left: x, top: y }}
          >
            {seat && <b>J{seat}</b>}
            <img src={classes[classId].portrait} draggable={false} alt="" />
            <span style={{ transform: `rotate(${angle}rad)` }} />
          </div>
        );
      })}
      <div
        className="camera-controls"
        role="group"
        aria-label="Cámara del tablero"
        data-view={view}
        data-mode={mode}
      >
        <span className="camera-state" role="status">
          <Camera size={14} aria-hidden />
          {label}
        </span>
        <button
          type="button"
          data-testid="camera-out"
          title="Alejar"
          aria-label="Alejar"
          onClick={() => onZoom(1 / zoomStep)}
        >
          <Minus size={18} aria-hidden />
        </button>
        <button
          type="button"
          data-testid="camera-in"
          title="Acercar"
          aria-label="Acercar"
          onClick={() => onZoom(zoomStep)}
        >
          <Plus size={18} aria-hidden />
        </button>
        <button
          type="button"
          data-testid="camera-overview"
          title="Mapa completo"
          aria-label="Mapa completo"
          aria-pressed={view === "overview"}
          onClick={onOverview}
        >
          <Map size={18} aria-hidden />
        </button>
        <button
          type="button"
          data-testid="camera-center"
          className="camera-center"
          title="Volver al personaje activo"
          aria-label="Volver al personaje activo"
          onClick={onCenter}
        >
          <LocateFixed size={18} aria-hidden />
        </button>
      </div>
    </>
  );
}
