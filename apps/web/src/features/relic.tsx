import { useEffect, useRef } from "react";
import type { ItemView, PlayerView } from "@umbral/protocol";
import { inkFor, prize } from "./treasure-actor-art";

// Mismo dibujo que la recompensa de la mesa, sin reproducir la apertura.
export function Relic({
  hero,
  item,
}: {
  hero: PlayerView["classId"];
  item: ItemView;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 24, 24);
    ctx.save();
    ctx.translate(12, 12);
    if (!item.slot) ctx.scale(2, 2);
    prize(inkFor(ctx, false, item), hero, item);
    ctx.restore();
  }, [hero, item]);
  return (
    <canvas
      aria-hidden
      ref={canvas}
      width={24}
      height={24}
      className="relic"
      data-potion={item.slot ? undefined : item.definitionId}
    />
  );
}

export function CurseSeal() {
  return (
    <svg
      className="curse-seal"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden
      shapeRendering="crispEdges"
    >
      <path fill="#552d83" d="M4 9h8v7l-4-2-4 2z" />
      <path fill="#c4a0ff" d="M5 1h6v1h2v2h1v6h-2v2H9v1H6v-1H4v-2H2V4h1V2h2z" />
      <path fill="#8350bf" d="M5 3h6v2h1v4h-2v2H6V9H4V5h1z" />
      <path fill="#1a1229" d="M9 1h2L8 6h3L7 13H5l3-6H5z" />
    </svg>
  );
}
