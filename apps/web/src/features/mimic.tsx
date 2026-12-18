import { useLayoutEffect, useRef } from "react";
import type { GameView, PlayerView } from "@umbral/protocol";
import { drawMimic } from "./mimic-art";
import type { TableSoundKind } from "../ui/table-sound";

export const mimicTiming = { snap: 1400, reveal: 1800, end: 3600 };

// El resultado lo confirma el servidor. La pieza puede haber salido de
// la bolsa al equiparla o descartarla. La mordida siempre deja su marca.
export function mimicFor(game: GameView, player: PlayerView) {
  const stop = game.roadStop;
  if (stop?.kind !== "mimic" || !game.dungeon?.treasure) return;
  const deal = stop.deals.find(
    (d) => d.playerId === player.id && d.choice === "risk",
  );
  if (!deal) return;
  const bitten = player.boon === "bite";
  const weapon = bitten
    ? undefined
    : game.items[`${player.id}:road:${game.stage}:${game.dungeon.room}`];
  return { bitten, weapon, result: deal.result };
}

export type MimicResult = NonNullable<ReturnType<typeof mimicFor>>;
export type Cue = (kind: TableSoundKind) => void;

export function MimicActor({
  player,
  outcome,
  moon,
  initial,
  reduced,
  cue,
}: {
  player: PlayerView;
  outcome: MimicResult;
  moon: boolean;
  initial: boolean;
  reduced: boolean;
  cue: Cue;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { classId } = player;
  const { bitten, weapon } = outcome;
  // Una resincronización vuelve a crear el objeto de equipo, no la escena.
  // Si ya se descartó, solo se reconstruye su silueta de clase.
  const item = useRef(
    weapon ??
      (bitten ? undefined : { slot: "weapon" as const, definitionId: "" }),
  );
  const played = useRef(initial);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const still = reduced || played.current;
    const start = performance.now();
    let frame = 0,
      next = 0,
      snap = false,
      revealed = played.current;
    if (!still) cue("mimicWake");
    function paint(now: number) {
      const ms = still
        ? mimicTiming.end
        : Math.min(mimicTiming.end, now - start);
      if (ms >= next || ms === mimicTiming.end) {
        drawMimic(ctx!, classId, item.current, ms, moon);
        next = ms + 30;
        if (!still && !snap && ms >= mimicTiming.snap) {
          snap = true;
          if (ms < mimicTiming.reveal) cue("mimicSnap");
        }
        if (!revealed && ms >= mimicTiming.reveal) {
          revealed = true;
          played.current = true;
          cue(bitten ? "mimicBite" : "mimicWin");
        }
      }
      if (ms < mimicTiming.end) frame = requestAnimationFrame(paint);
    }
    paint(start);
    return () => cancelAnimationFrame(frame);
  }, [classId, moon, bitten, reduced, cue]);
  return (
    <canvas
      ref={canvas}
      width={128}
      height={136}
      aria-hidden="true"
      data-testid="mimic-actor"
    />
  );
}
