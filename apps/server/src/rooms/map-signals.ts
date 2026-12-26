import type { Game } from "@umbral/core";
import { signalRequestSchema, type MapSignal } from "@umbral/protocol";
import type { Auth } from "../application/campaigns.js";

function visible(game: Game, mark: MapSignal, now: number) {
  if (
    mark.expiresAt <= now ||
    game.status !== "ACTIVE" ||
    game.pausedAt !== undefined ||
    game.wheel ||
    !game.plan ||
    game.plan.step === "resolve" ||
    mark.since !== game.plan.since
  )
    return false;
  const hero = game.players.find((p) => p.id === mark.playerId);
  if (!hero || hero.crossed || hero.hp <= 0) return false;
  // La señal de peligro expresa una opinión, nunca consulta trampas ocultas.
  const { x, y } = mark;
  const { minX, minY, width, height, walls } = game.map;
  const here = (p: { x: number; y: number }) => p.x === x && p.y === y;
  return (
    x >= minX &&
    x < minX + width &&
    y >= minY &&
    y < minY + height &&
    !walls.some(here) &&
    (mark.kind !== "target" || game.enemies.some((e) => e.hp > 0 && here(e)))
  );
}

// Solo vive en esta sala. La sesión se vuelve a autorizar en cada difusión.
export class MapSignals {
  private marks = new Map<string, MapSignal>();
  private nextAt = new Map<string, number>();

  request(session: string, auth: Auth, input: unknown, now: number) {
    if (
      auth.role !== "PLAYER" ||
      !auth.playerId ||
      now < (this.nextAt.get(session) ?? 0)
    )
      return false;
    const parsed = signalRequestSchema.safeParse(input);
    if (!parsed.success) return false;
    this.nextAt.set(session, now + 1000);
    this.marks.set(session, {
      ...parsed.data,
      playerId: auth.playerId,
      expiresAt: now + 7000,
    });
    return true;
  }

  remove(session: string) {
    this.marks.delete(session);
    this.nextAt.delete(session);
  }

  authorized(game: Game, sessions: string[], now: number) {
    const marks: MapSignal[] = [];
    for (const session of sessions) {
      const mark = this.marks.get(session);
      if (!mark) continue;
      if (visible(game, mark, now)) marks.push(mark);
      else this.marks.delete(session);
    }
    return marks.sort((a, b) => a.expiresAt - b.expiresAt);
  }
}
