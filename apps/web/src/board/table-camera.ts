import type Phaser from "phaser";
import type { GameView } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import type { EdgeMarker } from "./camera-controls";
import { attackShots, type CameraShot, type ShotInput } from "./camera-shots";
import {
  edgeMarkers,
  exploreFrame,
  overviewFrame,
  shotFrame,
  zoomAt,
  type Frame,
  type Screen,
} from "./camera-framing";
import {
  cameraScrollRange,
  tileCenter,
  worldViewport,
  zoomForExtraTiles,
  TILE_SIZE,
} from "./camera-geometry";

type Point = { x: number; y: number };
export type CameraView = "auto" | "manual" | "overview";
export type CameraUI = { view: CameraView; markers: EdgeMarker[] };

export class TableCamera {
  private view: CameraView = "auto";
  private frame: Frame;
  private screen: Screen;
  private motion?: {
    start: Frame;
    end: Frame;
    duration: number;
    elapsed: number;
  };
  private sequence?: { shots: CameraShot[]; elapsed: number };
  private pulse?: { strength: number; elapsed: number };
  private phaseChange = false;
  private phaseRemaining = 0;
  private showingAttack = false;
  private previousMarkers = "";
  private signature = "";
  private dirty = true;
  private following = "";
  private mode: Preferences["cameraMode"];
  private reduced: boolean;

  constructor(
    private camera: Phaser.Cameras.Scene2D.Camera,
    private host: HTMLElement,
    private game: GameView,
    preferences: Preferences,
    private spawn: Point,
    private notify: (state: CameraUI) => void,
  ) {
    this.mode = preferences.cameraMode;
    this.reduced = preferences.reducedMotion;
    this.screen = this.measure();
    this.frame = {
      ...spawn,
      zoom:
        zoomForExtraTiles(this.screen) * (this.mode === "strategic" ? 0.77 : 1),
    };
    if (game.dungeon) this.frame = overviewFrame(game.map, this.screen);
    this.apply();
  }

  private measure(): Screen {
    const { width, height } = this.camera;
    const hud =
      parseFloat(
        getComputedStyle(this.host).getPropertyValue("--table-hud-height"),
      ) || 0;
    // La guardia real agrega una línea extra, y el aviso puede ocupar dos
    // cuando cambia el ancho. Medimos el borde real en la misma mesa.
    const banner = this.host
      .closest?.(".table-view")
      ?.querySelector(":scope > .boss-health, :scope > .table-objective");
    const occupied = banner ? banner.getBoundingClientRect().bottom + 8 : 0;
    return {
      width,
      height,
      hud: Math.min(Math.max(hud, occupied), height * 0.4),
    };
  }

  private bound(frame: Frame): Frame {
    const viewport = worldViewport(this.screen, frame.zoom);
    const range = cameraScrollRange(this.game.map, viewport, this.spawn);
    const halfX = viewport.width / 2,
      halfY = viewport.height / 2;
    const inset = 1.5 * TILE_SIZE;
    const x = Math.max(
      range.minX + halfX - inset,
      Math.min(range.maxX + halfX + inset, frame.x),
    );
    const y = Math.max(
      range.minY + halfY - inset - this.screen.hud / frame.zoom,
      Math.min(range.maxY + halfY + inset, frame.y),
    );
    return { x, y, zoom: frame.zoom };
  }

  private move(target: Frame, duration: number) {
    const end = this.view === "overview" ? target : this.bound(target);
    this.motion = undefined;
    if (this.reduced || duration <= 0) this.frame = end;
    else this.motion = { start: this.frame, end, duration, elapsed: 0 };
    this.dirty = true;
  }

  private focus(duration: number, steady = false) {
    if (this.game.dungeon) {
      this.move(overviewFrame(this.game.map, this.screen), duration);
      return;
    }
    const active = this.game.players.find(
      (p) => p.id === this.game.activePlayerId,
    );
    if (!active) return;
    const party = this.game.players.filter((p) => p.hp > 0 && !p.crossed);
    const target = exploreFrame(
      active,
      party,
      this.screen,
      this.mode,
      steady ? this.frame : undefined,
    );
    this.move(target, duration);
  }

  private bossFrame() {
    const boss =
      this.game.dungeon?.room === 3
        ? this.game.enemies[0]
        : this.game.enemies.find((e) => e.id === "selene");
    if (!boss) return;
    const frame = shotFrame([boss], this.screen, 2.35);
    // Reservar el tercio inferior para los títulos sin ocultar el cuerpo.
    frame.y += (this.screen.height * 0.085) / frame.zoom;
    return frame;
  }
  introduce(remaining: number) {
    if (
      this.view !== "auto" ||
      this.reduced ||
      this.mode === "strategic" ||
      remaining <= 500
    )
      return;
    const frame = this.bossFrame();
    if (!frame) return;
    this.phaseRemaining = remaining - 450;
    this.move(frame, Math.min(1450, this.phaseRemaining * 0.5));
  }

  sync(
    game: GameView,
    preferences: Preferences,
    duration: number,
    phaseChange: boolean,
  ) {
    const turnChanged = game.activePlayerId !== this.game.activePlayerId;
    this.game = game;
    const changed = this.mode !== preferences.cameraMode;
    const reduce = preferences.reducedMotion && !this.reduced;
    this.mode = preferences.cameraMode;
    this.reduced = preferences.reducedMotion;
    this.dirty = true;
    const key = JSON.stringify([
      game.activePlayerId,
      game.players.map((p) => [p.id, p.x, p.y, p.hp > 0, p.crossed]),
    ]);
    const moved = key !== this.following;
    const initial = !this.following;
    this.following = key;
    if (changed) {
      this.center();
      return;
    }
    if (reduce) {
      this.cancel();
      if (this.view === "overview")
        this.move(overviewFrame(game.map, this.screen), 0);
      else if (this.view === "auto") this.focus(0);
    }
    if (this.view !== "auto") return;
    if (phaseChange && this.mode === "cinematic" && !this.reduced)
      this.phaseChange = true;
    if (moved && !initial && !this.showingAttack) {
      this.phaseRemaining = 0;
      this.focus(duration || 470, !turnChanged);
    }
  }

  resize() {
    this.screen = this.measure();
    if (this.view === "overview")
      this.move(overviewFrame(this.game.map, this.screen), 0);
    else if (this.view === "manual")
      this.move(
        { ...this.frame, zoom: Math.max(this.frame.zoom, this.minimum) },
        0,
      );
    else if (this.showingAttack && this.currentShot)
      this.shot(this.currentShot, 0);
    else if (this.phaseRemaining) {
      const boss = this.bossFrame();
      if (boss) this.move(boss, 0);
    } else this.focus(0);
    this.apply();
  }

  private get minimum() {
    return overviewFrame(this.game.map, this.screen).zoom;
  }
  private cancel() {
    this.motion = undefined;
    this.sequence = undefined;
    this.currentShot = undefined;
    this.pulse = undefined;
    this.showingAttack = false;
    this.phaseChange = false;
    this.phaseRemaining = 0;
    this.dirty = true;
  }
  center() {
    this.cancel();
    this.view = "auto";
    this.focus(420);
  }
  overview() {
    if (this.view === "overview") return this.center();
    this.cancel();
    this.view = "overview";
    this.move(overviewFrame(this.game.map, this.screen), 450);
  }
  manual(
    factor: number,
    anchor = { x: this.screen.width / 2, y: this.screen.height / 2 },
    shift = { x: 0, y: 0 },
  ) {
    this.cancel();
    this.view = "manual";
    const next = zoomAt(this.frame, this.screen, anchor, factor, this.minimum);
    next.x -= shift.x / next.zoom;
    next.y -= shift.y / next.zoom;
    this.move(next, 0);
    this.apply();
  }

  private currentShot?: CameraShot;
  private shot(shot: CameraShot, duration = shot.duration) {
    this.currentShot = shot;
    this.move(shotFrame(shot.points, this.screen, shot.zoom), duration);
    if (shot.shake && duration && this.mode === "cinematic")
      this.pulse = { strength: shot.shake, elapsed: 0 };
  }
  attack(input: ShotInput, rollOnly = false) {
    if (this.view !== "auto" || this.reduced) return;
    const cinematic = this.mode === "cinematic" && !rollOnly;
    const shots = attackShots(input, cinematic);
    if (!shots.length) return;
    if (this.mode === "strategic") {
      const { width, height, hud } = this.screen;
      const visible = shots[0].points.every((p) => {
        const pos = tileCenter(p);
        const y = (pos.y - this.frame.y) * this.frame.zoom + height / 2;
        return (
          Math.abs(pos.x - this.frame.x) * this.frame.zoom < width / 2 - 38 &&
          y > hud + 55 &&
          y < height - 35
        );
      });
      if (visible) return;
      shots[0] = { ...shots[0], zoom: 0.77 };
    }
    this.showingAttack = true;
    this.phaseRemaining = 0;
    this.sequence = { elapsed: 0, shots };
    this.stepShots(0);
  }
  private stepShots(delta: number) {
    const seq = this.sequence;
    if (!seq) return;
    seq.elapsed += delta;
    while (seq.shots.length && seq.shots[0].at <= seq.elapsed)
      this.shot(seq.shots.shift()!);
  }
  // La presentación existente avisa su fin. La cámara nunca añade tiempos
  // a los comandos ni participa en el acuse de la animación.
  finish() {
    if (this.view !== "auto") return;
    const boss =
      this.phaseChange &&
      this.game.enemies.find((e) => e.id === "selene" && e.hp > 0);
    if (boss) {
      this.cancel();
      this.move(shotFrame([boss], this.screen, 1.52), 360);
      this.phaseRemaining = 900;
    } else if (this.showingAttack) {
      this.cancel();
      this.focus(480);
    }
  }

  tick(delta: number) {
    this.stepShots(delta);
    if (this.phaseRemaining > 0) {
      this.phaseRemaining = Math.max(0, this.phaseRemaining - delta);
      if (!this.phaseRemaining) this.focus(450);
    }
    const move = this.motion;
    if (move) {
      move.elapsed += delta;
      const t = Math.min(1, move.elapsed / move.duration);
      const ease = 0.5 - 0.5 * Math.cos(t * Math.PI);
      const blend = (a: number, b: number) => a + (b - a) * ease;
      this.frame = {
        x: blend(move.start.x, move.end.x),
        y: blend(move.start.y, move.end.y),
        zoom: blend(move.start.zoom, move.end.zoom),
      };
      if (t >= 1) this.motion = undefined;
      this.dirty = true;
    }
    if (this.pulse) {
      this.pulse.elapsed += delta;
      if (this.pulse.elapsed >= 175) this.pulse = undefined;
      this.dirty = true;
    }
    if (this.dirty) this.apply();
  }

  private apply() {
    this.dirty = false;
    const { width, height } = this.screen;
    const { x, y, zoom } = this.frame;
    const time = this.pulse?.elapsed ?? 0;
    const n = ((this.pulse?.strength ?? 0) * (1 - time / 175)) / zoom;
    this.camera.setZoom(zoom);
    this.camera.setScroll(
      x - width / 2 + n * Math.sin(time * 0.15),
      y - height / 2 + n * Math.sin(time * 0.21),
    );
    const data = this.host.dataset;
    const sig = [
      width,
      height,
      x,
      y,
      zoom,
      this.view,
      this.mode,
      this.showingAttack,
      this.phaseRemaining > 0,
    ].join(":");
    if (sig !== this.signature) {
      this.signature = sig;
      data.cameraZoom = String(zoom);
      data.cameraLeft = String(x - width / 2 / zoom);
      data.cameraTop = String(y - height / 2 / zoom);
      data.cameraWorldWidth = String(width / zoom);
      data.cameraWorldHeight = String(height / zoom);
      data.cameraMode = this.mode;
      data.cameraView = this.view;
      data.cameraFocus = this.phaseRemaining
        ? "phase"
        : this.showingAttack
          ? "attack"
          : "party";
    }
    const markers =
      this.view === "overview"
        ? []
        : edgeMarkers(this.game.players, this.frame, this.screen);
    const key = this.view + JSON.stringify(markers);
    if (key !== this.previousMarkers) {
      this.previousMarkers = key;
      this.notify({ view: this.view, markers });
    }
  }
}
