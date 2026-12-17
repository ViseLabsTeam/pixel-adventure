import { useEffect, useRef } from "react";
import { Footprints } from "lucide-react";
import { moonSites } from "@umbral/content";
import { drawMoonSite } from "../animation/moon-sites";
import { MoonDialog } from "./moon-detail";
import {
  openTerrain,
  visitFromSide,
  visitRoute,
  type MoonPlace,
} from "./moon-places";
import type { MoonPoint } from "./moon-path";
import { guardedTerrain } from "./moon-watchers";

export function MoonSiteDetail({
  site,
  origin,
  enemies,
  select,
  close,
  visit,
}: {
  site: MoonPlace;
  origin: MoonPoint;
  enemies: boolean;
  select: (site: MoonPlace) => void;
  close: () => void;
  visit: () => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const route = visitRoute(
    enemies ? guardedTerrain : openTerrain,
    origin,
    site,
  );
  useEffect(() => {
    const ctx = canvas.current!.getContext("2d")!;
    ctx.clearRect(0, 0, 80, 80);
    ctx.save();
    ctx.translate(40, 40);
    drawMoonSite(ctx, site.kind);
    ctx.restore();
  }, [site.kind]);
  return (
    <MoonDialog testId="moon-site-detail" close={close}>
      <small>Objetos del Santuario</small>
      <h2 id="moon-name">{site.name}</h2>
      <div className="moon-site-summary">
        <canvas ref={canvas} width={80} height={80} aria-hidden />
        <p>{site.description}</p>
      </div>
      <div className="moon-stats">
        <span>
          X {site.x} · Y {site.y}
        </span>
        <span>
          {visitFromSide(site)
            ? "Desde una casilla vecina"
            : "Casilla transitable"}
        </span>
      </div>
      <label className="moon-site-picker">
        Elegir ubicación
        <select
          value={site.id}
          onChange={(e) => {
            const next = moonSites.find(
              (candidate) => candidate.id === e.target.value,
            );
            if (next) select(next);
          }}
        >
          {moonSites.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {item.x}, {item.y}
            </option>
          ))}
        </select>
      </label>
      <p className="moon-site-hint">
        En la vista previa solo podés acercarte. Para usar el objeto, abrí una
        partida.
      </p>
      <button
        className="moon-action"
        data-testid="moon-approach"
        disabled={!route}
        onClick={visit}
      >
        <Footprints aria-hidden />
        {!route
          ? "Sin ruta disponible"
          : route.length === 0
            ? "Ya estás ahí"
            : `Acercarme · ${route.length} ${route.length === 1 ? "paso" : "pasos"}`}
      </button>
    </MoonDialog>
  );
}
