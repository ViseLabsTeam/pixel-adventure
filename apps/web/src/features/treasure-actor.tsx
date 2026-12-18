import { useLayoutEffect, useRef } from "react";
import type { ItemView, PlayerView } from "@umbral/protocol";
import { drawTreasureActor } from "./treasure-actor-scene";

type Props = {
  classId: PlayerView["classId"];
  item?: ItemView;
  playing: boolean;
  reducedMotion: boolean;
  moon: boolean;
  opened?: boolean;
};

export function TreasureActor({
  classId,
  item,
  playing,
  reducedMotion,
  moon,
  opened = false,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const itemRef = useRef(item);
  useLayoutEffect(() => {
    itemRef.current = item;
  }, [item]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    let frame = 0;
    const start = performance.now();
    const still = reducedMotion || (!playing && !!itemRef.current);
    let next = start;
    function render(now: number) {
      const reward = itemRef.current;
      const elapsed = still ? (reward ? 3000 : 0) : Math.max(0, now - start);
      if (now >= next || (elapsed >= 3000 && reward)) {
        drawTreasureActor(ctx!, classId, reward, elapsed, moon, opened);
        next = now + (reward ? 32 : 80);
      }
      if (!still && (!reward || elapsed < 3000))
        frame = requestAnimationFrame(render);
    }
    render(start);
    return () => cancelAnimationFrame(frame);
  }, [
    classId,
    item?.id,
    item?.definitionId,
    item?.slot,
    item?.gear?.rarity,
    playing,
    reducedMotion,
    moon,
    opened,
  ]);
  return (
    <canvas
      ref={canvas}
      width={128}
      height={136}
      aria-hidden="true"
      data-testid="treasure-actor"
      style={{
        width: "100%",
        height: "auto",
        imageRendering: "pixelated",
        display: "block",
        pointerEvents: "none",
      }}
    />
  );
}
