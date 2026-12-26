import { travelerName } from "../ui/party";
import { useEffect, useMemo, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import Phaser from "phaser";
import { royalHex } from "./royal-hex";
import {
  actorRecipes,
  animationTimings,
  classes,
  combatPresentation,
  courtyardSpawns,
  moonSanctuary,
  diceTimings,
  movementStepMs,
} from "@umbral/content";
import type { GameView } from "@umbral/protocol";
import { battleSpeed } from "@umbral/protocol";
import type { Preferences } from "../ui/shared";
import { playTableSound, type TableSoundKind } from "../ui/table-sound";
import {
  attackAudio,
  boardAudio,
  resultSound,
  stepSound,
} from "../ui/table-sound-events";
import { facingOriginX } from "./sprite-facing";
import { flightPlan } from "./attack-flight";
import { drawDungeon } from "./dungeon-art";
import { DungeonLayer, tacticalImpact } from "./dungeon-layer";
import { drawFallen, playRevive } from "./revive";
import { drawRemains } from "./remains";
import { playSpirits } from "./spirit-fx";
import { launchProjectile } from "./projectile";
import { goblinId, goblinAction, prepareGoblin } from "./goblin-art";
import { launchGoblinSlash } from "./goblin-slash";
import type { Clip } from "./pose-atlas";
import {
  archerId,
  archerIdle,
  preloadArcher,
  prepareArcher,
} from "./archer-art";
import { impactKnockback, isDamagingImpact } from "./impact-knockback";
import {
  BOARD_OFFSET as OFFSET,
  TILE_SIZE as TILE,
  initialFocusTile,
  tileCenter,
} from "./camera-geometry";
import { TableCamera, type CameraUI } from "./table-camera";
import { bindCamera } from "./camera-input";
import { CameraControls } from "./camera-controls";
import treeLayers from "../../../../assets/mapas/generated/trees.json";
import { designs, hasDesign, type DesignId } from "./forge-art";
import { prepareEnemy, playEnemyAttack } from "./enemy-art";
import { playCombo } from "./combo-fx";
import { addMoonSite } from "./moon-decor";
import { supportArt } from "./support-art";
import { mageArt, prepareHero, playHeroAttack, type HeroArt } from "./mage-art";
import { warriorArt } from "./warrior-art";
import { necromancerArt } from "./necromancer-art";
import { paladinArt } from "./paladin-art";
import { rangerArt } from "./ranger-art";
import { showPeriodicDamage, updateMarkers } from "./status-markers";
import { showPassiveImpact, updatePassiveAura } from "./passive-effects";
import { castTargets, passiveImpacts } from "./passive-impacts";
import { FissureLayer } from "./fissure";
import { paintCones, updateVisionMarker, visionPlan } from "./vision";
import "./vision.css";
import { criticalFlash, playCounter, playDodge } from "./outcome-effects";
import { drawExecution, isExecution } from "./finishing-blow";
import {
  impactLabel,
  impactTiming,
  isBoardAttack,
  delaysAttack,
  rollDodgeDelay,
} from "./outcome-presentation";
const heroArt = {
  mage: mageArt,
  druid: supportArt("druid"),
  bard: supportArt("bard"),
  necromancer: necromancerArt(),
  warrior: warriorArt,
  paladin: paladinArt,
  archer: rangerArt,
} satisfies Record<HeroArt["id"], HeroArt>;
function isHero(id: string): id is keyof typeof heroArt {
  return Object.hasOwn(heroArt, id);
}
const actorArt = { ...actorRecipes.players, ...actorRecipes.enemies };
type ActorArtId = keyof typeof actorArt | DesignId;
type ImpactVisual = Phaser.GameObjects.Sprite | Phaser.GameObjects.Container;
type ActorEffect = {
  particles: Phaser.GameObjects.Arc[];
  glow?: Phaser.GameObjects.Arc;
  tweens: Phaser.Tweens.Tween[];
  timer: Phaser.Time.TimerEvent;
};
function hasPoseAtlas(
  id: string,
): id is typeof archerId | typeof goblinId | DesignId | keyof typeof heroArt {
  return isHero(id) || id === archerId || id === goblinId || hasDesign(id);
}
const ART_VERSION = "dungeon-20261217";
// Marcadores provisionales hasta disponer del arte de pilares y del rey.
function drawPillar(g: Phaser.GameObjects.Graphics, active: boolean) {
  const accent = active ? 0x73ffdb : 0xffd381;
  g.fillStyle(0x091718, 0.75).fillEllipse(0, 21, 56, 15);
  if (active) {
    g.lineStyle(3, accent).strokeEllipse(0, 21, 56, 15);
    g.fillStyle(accent, 0.2).fillCircle(0, -9, 24);
  }
  g.fillStyle(0x17222f).fillRect(-12, -17, 24, 38);
  g.lineStyle(2, accent).strokeRect(-12, -17, 24, 38);
  for (const y of [-20, 16]) {
    g.fillStyle(0x38414a).fillRect(-17, y, 34, 7);
    g.lineStyle(2, accent).strokeRect(-17, y, 34, 7);
  }
  g.lineStyle(3, accent).strokeTriangle(-7, 2, 0, -7, 7, 2);
  if (active) {
    g.fillStyle(accent).fillTriangle(-7, 2, 0, 11, 7, 2);
    g.fillTriangle(-6, -24, 0, -34, 6, -24);
  }
}

function drawGoblinKing(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x210f25).fillCircle(0, -5, 29);
  g.lineStyle(3, 0xffba50).strokeCircle(0, -5, 27);
  for (const side of [-1, 1]) {
    g.fillStyle(0x99cd56).fillTriangle(
      14 * side,
      -13,
      34 * side,
      -19,
      17 * side,
      1,
    );
    g.fillStyle(0x43622d).fillTriangle(
      17 * side,
      -10,
      28 * side,
      -15,
      18 * side,
      -4,
    );
  }
  g.fillStyle(0xffba50);
  g.fillTriangle(-19, -19, -24, -37, -5, -20);
  g.fillTriangle(19, -19, 24, -37, 5, -20);
  g.fillTriangle(-11, -21, 0, -40, 11, -21);
  g.fillRect(-19, -23, 38, 5);
  g.fillStyle(0xff475b).fillCircle(0, -25, 4);
}

class Courtyard extends Phaser.Scene {
  private poseClips: Record<string, Record<string, Clip>> = {};
  snapshot: GameView;
  preferences: Preferences;
  actors = new Map<string, Phaser.GameObjects.Container>();
  private captions = new Map<string, Phaser.GameObjects.Text>();
  grid?: Phaser.GameObjects.Graphics;
  highlights?: Phaser.GameObjects.Graphics;
  private signalLayer?: Phaser.GameObjects.Graphics;
  decor?: Phaser.GameObjects.Container;
  private gridSignature = "";
  private scenerySignature = "";
  private initialCameraCenter: { x: number; y: number };
  director?: TableCamera;
  ready = false;
  positions = new Map<string, { x: number; y: number }>();
  displayedHp = new Map<string, number>();
  displayedMaxHp = new Map<string, number>();
  pendingImpacts = new Map<string, number>();
  private heroCasts = 0;
  private presentationEpoch = 0;
  private ground?: FissureLayer;
  private dungeonLayer?: DungeonLayer;
  private fallen?: Phaser.GameObjects.Graphics;
  private remains?: Phaser.GameObjects.Graphics;
  private received = performance.now();
  cones?: Phaser.GameObjects.Graphics;
  private vision = visionPlan([]);
  private pendingFissure?: string;
  private syncMarkers(waitForImpact = false) {
    const { players, enemies } = this.snapshot;
    const entities = [...players.filter((p) => !p.crossed), ...enemies];
    for (const entity of entities) {
      const actor = this.actors.get(entity.id);
      if (!actor) continue;
      if (this.heroCasts && !this.preferences.reducedMotion) {
        actor.getByName("combat-status")?.destroy();
        continue;
      }
      // During the dice roll, don't reveal a hit by adding a new status.
      if (
        waitForImpact &&
        this.snapshot.animationPending &&
        !this.preferences.reducedMotion &&
        this.pendingImpacts.has(entity.id) &&
        entity.effects?.length
      )
        continue;
      updateMarkers(this, actor, entity, this.healthOffset(entity), entities);
    }
  }
  private impactVisuals = new Map<
    string,
    {
      visual: ImpactVisual;
      baseX: number;
      baseY: number;
      offset: { x: number; y: number };
      timer: Phaser.Time.TimerEvent;
      knockbackTween?: Phaser.Tweens.Tween;
      returnTween?: Phaser.Tweens.Tween;
      restoreColor: () => void;
    }
  >();
  private actorEffects = new Map<string, ActorEffect>();
  seen = new Set<string>();
  initialized = false;
  visualJobs = new Set<() => void>();
  private resultCue?: TableSoundKind;
  finishPresentation() {
    if (this.visualJobs.size) return;
    if (this.resultCue) {
      playTableSound(this.resultCue, this.preferences);
      this.resultCue = undefined;
    }
    this.director?.finish();
    if (this.snapshot.status === "WON" || this.snapshot.status === "LOST")
      this.onFinalStrike();
    else if (this.snapshot.animationPending)
      this.onAnimationComplete(this.snapshot.revision);
  }
  setActorDepth(actor: Phaser.GameObjects.Container) {
    actor.setDepth(
      10 + (actor.y + 25 - OFFSET) / TILE - this.snapshot.map.minY,
    );
  }
  beginVisual() {
    const done = () => {
      if (!this.visualJobs.delete(done)) return;
      this.finishPresentation();
    };
    this.visualJobs.add(done);
    return done;
  }
  face(actor: Phaser.GameObjects.Container, fromX: number, targetX: number) {
    if (fromX === targetX) return;
    const sprite = actor.getByName(
      "sprite",
    ) as Phaser.GameObjects.Sprite | null;
    if (sprite) {
      const sourceOriginX = sprite.flipX ? 1 - sprite.originX : sprite.originX;
      const facingLeft = targetX < fromX;
      sprite
        .setFlipX(facingLeft)
        .setOrigin(facingOriginX(sourceOriginX, facingLeft), sprite.originY);
    }
    const marker = (actor.getByName("facing") ??
      (
        actor.getByName("impact-visual") as Phaser.GameObjects.Container | null
      )?.getByName("facing")) as Phaser.GameObjects.Text | null;
    marker?.setText(targetX < fromX ? "◀" : "▶");
  }
  private syncImpactMarker() {
    const host = this.game.canvas.parentElement;
    if (!host) return;
    const first = this.impactVisuals.entries().next().value;
    if (!first) {
      delete host.dataset.impactTargetId;
      delete host.dataset.impactOffsetX;
      delete host.dataset.impactOffsetY;
      return;
    }
    const [id, impact] = first;
    host.dataset.impactTargetId = id;
    host.dataset.impactOffsetX = String(impact.offset.x);
    host.dataset.impactOffsetY = String(impact.offset.y);
  }
  private clearImpactVisual(id: string) {
    const impact = this.impactVisuals.get(id);
    if (!impact) return;
    impact.timer.remove();
    impact.knockbackTween?.stop();
    impact.returnTween?.stop();
    impact.visual.setPosition(impact.baseX, impact.baseY);
    impact.restoreColor();
    this.impactVisuals.delete(id);
    this.syncImpactMarker();
  }
  private clearActorEffect(id: string) {
    const effect = this.actorEffects.get(id);
    if (!effect) return;
    effect.timer.remove();
    for (const tween of effect.tweens) tween.stop();
    for (const particle of effect.particles) particle.destroy();
    effect.glow?.destroy();
    this.actorEffects.delete(id);
  }
  private showActorEffect(
    id: string,
    actor: Phaser.GameObjects.Container,
    kind: "damage" | "equip" | "potion",
  ) {
    if (this.preferences.reducedMotion) return;
    this.clearActorEffect(id);
    if (kind !== "damage" && this.impactVisuals.has(id)) return;
    const duration = kind === "damage" ? 450 : 1000;
    const colors =
      kind === "damage"
        ? [0xff454e, 0xff8170]
        : kind === "equip"
          ? [0xfff7d7, 0xf5de96]
          : [0x9df5aa, 0x56d887];
    const particles: Phaser.GameObjects.Arc[] = [];
    const tweens: Phaser.Tweens.Tween[] = [];
    let glow: Phaser.GameObjects.Arc | undefined;
    if (kind !== "damage") {
      glow = this.add
        .circle(0, -30, 42, colors[0], 0.28)
        .setBlendMode(Phaser.BlendModes.ADD);
      actor.addAt(glow, 1);
      tweens.push(
        this.tweens.add({
          targets: glow,
          alpha: 0,
          scale: 1.35,
          duration,
          ease: "Sine.easeOut",
        }),
      );
    }
    for (let index = 0; index < 8; index++) {
      const angle = (index * Math.PI) / 4;
      const distance = kind === "damage" ? 30 : 24;
      const particle = this.add
        .circle(0, -26, index % 2 ? 2 : 3, colors[index % 2], 0.95)
        .setBlendMode(Phaser.BlendModes.ADD);
      actor.addAt(particle, (glow ? 2 : 1) + index);
      particles.push(particle);
      tweens.push(
        this.tweens.add({
          targets: particle,
          x: Math.cos(angle) * distance,
          y: -26 + Math.sin(angle) * distance - (kind === "damage" ? 0 : 10),
          alpha: 0,
          scale: 0.35,
          duration,
          ease: "Sine.easeOut",
        }),
      );
    }
    const effect: ActorEffect = {
      particles,
      glow,
      tweens,
      timer: this.time.delayedCall(duration, () => {
        if (this.actorEffects.get(id) === effect) this.clearActorEffect(id);
      }),
    };
    this.actorEffects.set(id, effect);
  }
  private showHitReaction(
    event: GameView["events"][number],
    target: Phaser.GameObjects.Container,
    entityId: string,
    attacker: { x: number; y: number },
    defender: { x: number; y: number },
  ) {
    if (!isDamagingImpact(event, this.preferences.reducedMotion)) return;
    this.clearActorEffect(entityId);
    this.clearImpactVisual(entityId);
    const sprite = target.getByName(
      "sprite",
    ) as Phaser.GameObjects.Sprite | null;
    const fallback = target.getByName(
      "impact-visual",
    ) as Phaser.GameObjects.Container | null;
    const visual: ImpactVisual | null = sprite ?? fallback;
    if (!visual) return;
    const baseX = visual.x;
    const baseY = visual.y;
    const offset = impactKnockback(attacker, defender);
    let restoreColor: () => void;
    if (sprite) {
      sprite.setTint(0xff0000).setTintMode(Phaser.TintModes.FILL);
      restoreColor = () => sprite.clearTint();
    } else {
      const body = fallback?.getByName(
        "fallback-body",
      ) as Phaser.GameObjects.Arc | null;
      const symbol = fallback?.getByName(
        "fallback-symbol",
      ) as Phaser.GameObjects.Text | null;
      const marker = fallback?.getByName(
        "facing",
      ) as Phaser.GameObjects.Text | null;
      const fill = body?.fillColor;
      const stroke = body?.strokeColor;
      body?.setFillStyle(0xff0000).setStrokeStyle(2, 0xff0000);
      symbol?.setColor("#ff0000");
      marker?.setColor("#ff0000");
      restoreColor = () => {
        body?.setFillStyle(fill).setStrokeStyle(2, stroke);
        symbol?.setColor("#ffe3ca");
        marker?.setColor("#ffe3ca");
      };
    }
    const timer = this.time.delayedCall(
      Math.min(1000, impactTiming(event.kind).display),
      () => this.clearImpactVisual(entityId),
    );
    this.impactVisuals.set(entityId, {
      visual,
      baseX,
      baseY,
      offset,
      timer,
      restoreColor,
    });
    this.syncImpactMarker();
    const impact = this.impactVisuals.get(entityId)!;
    impact.knockbackTween = this.tweens.add({
      targets: visual,
      x: baseX + offset.x,
      y: baseY + offset.y,
      duration: event.outcome === "critical" ? 270 : 120,
      ease: event.outcome === "critical" ? "Sine.easeInOut" : "Sine.easeOut",
      onComplete: () => {
        if (this.impactVisuals.get(entityId) !== impact) return;
        impact.returnTween = this.tweens.add({
          targets: visual,
          x: baseX,
          y: baseY,
          duration: 240,
          ease: "Sine.easeOut",
        });
      },
    });
  }
  update(_time: number, delta: number) {
    if (!this.ready) return;
    // Las siluetas de la fila de abajo sobrepasan su casilla. Mantener
    // los nombres por encima de todas ellas, aun durante una caminata.
    for (const [id, label] of this.captions) {
      const actor = this.actors.get(id);
      if (!actor) continue;
      label
        .setPosition(actor.x, actor.y + 29)
        .setAlpha(actor.alpha)
        .setVisible(actor.visible);
    }
    this.ground?.draw(this.time.now, this.preferences.reducedMotion);
    this.dungeonLayer?.draw(
      this.snapshot,
      this.time.now,
      this.preferences.reducedMotion,
      this.actors,
    );
    this.director?.tick(delta);
  }
  healthOffset(
    entity: GameView["players"][number] | GameView["enemies"][number],
  ) {
    if ("classId" in entity) return entity.classId === "paladin" ? -96 : -89;
    return entity.archetypeId === "final-boss" ||
      entity.archetypeId === "selene" ||
      entity.archetypeId === "varkhul" ||
      entity.archetypeId === "host"
      ? -96
      : hasDesign(entity.archetypeId)
        ? -76
        : -48;
  }
  drawHealth(
    actor: Phaser.GameObjects.Container,
    entity: GameView["players"][number] | GameView["enemies"][number],
    hp: number,
  ) {
    const player = "classId" in entity;
    let health = actor.getByName(
      "health",
    ) as Phaser.GameObjects.Graphics | null;
    if (!health) {
      health = this.add.graphics().setName("health");
      actor.add(health);
    }
    health.clear();
    // En formación la barra va entre los pies y la leyenda, dentro de la
    // casilla. Compensar la escala del actor mantiene el indicador legible.
    const compact = !!this.snapshot.dungeon?.formation;
    const healthY = compact ? 18 : this.healthOffset(entity);
    health.setScale(compact ? 1 / actor.scaleX : 1);
    const max = player ? entity.stats.maxHp : entity.maxHp;
    health.fillStyle(0x101915, 0.95).fillRoundedRect(-24, healthY, 48, 5, 2);
    health
      .fillStyle(player ? 0x7eb99b : 0xd67b6e)
      .fillRoundedRect(-24, healthY, 48 * Math.max(0, hp / max), 5, 2);
  }
  showImpact(
    event: GameView["events"][number],
    target: Phaser.GameObjects.Container,
    entity: GameView["players"][number] | GameView["enemies"][number],
    hp: number,
    attacker: { x: number; y: number } | undefined,
  ) {
    if (!target.active) return;
    const epoch = this.presentationEpoch;
    const finishHealth = () => {
      if (!target.active || epoch !== this.presentationEpoch) return;
      this.displayedHp.set(entity.id, hp);
      this.drawHealth(target, entity, hp);
      target.setAlpha(hp <= 0 ? ("classId" in entity ? 0.25 : 0) : 1);
      if (this.remains && !("classId" in entity))
        drawRemains(this.remains, this.snapshot.enemies, this.displayedHp);
      if (this.fallen && "classId" in entity && hp === 0)
        drawFallen(this.fallen, this.snapshot, this.displayedHp);
      const remaining = (this.pendingImpacts.get(entity.id) ?? 1) - 1;
      if (remaining > 0) this.pendingImpacts.set(entity.id, remaining);
      else {
        this.pendingImpacts.delete(entity.id);
        const player = this.snapshot.players.find((p) => p.id === entity.id);
        if (player && target.active)
          updatePassiveAura(
            this,
            target,
            player,
            this.preferences.reducedMotion,
          );
      }
    };
    const damaging = isDamagingImpact(event);
    if (this.preferences.reducedMotion) {
      finishHealth();
      return;
    }
    const timing = impactTiming(event.kind);
    const depth = 100 + this.snapshot.map.height;
    if (event.kind === "MISS" && event.outcome === "dodge" && attacker) {
      finishHealth();
      playDodge(
        this,
        tileCenter(attacker),
        target,
        impactLabel(event),
        depth,
        timing.display,
        () => this.preferences.reducedMotion,
        this.beginVisual(),
      );
      return;
    }
    if (attacker)
      this.showHitReaction(event, target, entity.id, attacker, entity);
    if (damaging) this.showActorEffect(entity.id, target, "damage");
    const done = this.beginVisual();
    const critical = damaging && event.outcome === "critical";
    const fx = critical
      ? criticalFlash(this, target, depth)
      : this.add
          .circle(
            target.x,
            target.y,
            15,
            event.ability === "ultimate" || event.kind === "GUARD"
              ? 0xffd261
              : 0xa7def2,
            0.7,
          )
          .setDepth(depth);
    this.tweens.add({
      targets: fx,
      scale: critical ? 1.55 : 2.5,
      alpha: 0,
      duration: Math.min(650, timing.display),
      onUpdate: () => fx.setVisible(epoch === this.presentationEpoch),
      onComplete: () => fx.destroy(),
    });
    const label = this.add
      .text(target.x, target.y - 40, impactLabel(event), {
        fontFamily: "Pixel Operator",
        fontSize:
          event.hits?.length || critical || event.kind === "COUNTER"
            ? "17px"
            : "21px",
        align: "center",
        color: critical
          ? "#ffdb57"
          : event.kind === "COUNTER"
            ? "#affff3"
            : "#fff2cf",
        stroke: "#241b15",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(101 + this.snapshot.map.height);
    const current = this.displayedHp.get(entity.id) ?? hp;
    const execution = isExecution(event, !("classId" in entity), current, hp)
      ? this.add
          .graphics()
          .setDepth(depth)
          .setPosition(target.x, target.y - 13)
      : undefined;
    const side = attacker && attacker.x > entity.x ? -1 : 1;
    const clock = { elapsed: 0 };
    this.tweens.add({
      targets: clock,
      elapsed: timing.display,
      duration: timing.display,
      onUpdate: () => {
        if (!target.active || epoch !== this.presentationEpoch) {
          label.setVisible(false);
          execution?.setVisible(false);
          return;
        }
        const t = clock.elapsed / timing.display;
        if (execution)
          target.setAlpha(drawExecution(execution, t, side, critical));
        label.setY(target.y - 40 - 45 * t).setAlpha(1 - t * t);
        if (clock.elapsed <= timing.hold || current === hp) return;
        const value =
          current +
          ((hp - current) * (clock.elapsed - timing.hold)) / timing.linger;
        this.displayedHp.set(entity.id, value);
        this.drawHealth(target, entity, value);
      },
      onComplete: () => {
        execution?.destroy();
        finishHealth();
        label.destroy();
        done();
      },
    });
  }
  animate(
    actor: Phaser.GameObjects.Container,
    classId: ActorArtId,
    action: string,
  ) {
    const sprite = actor.getByName("sprite") as Phaser.GameObjects.Sprite;
    const meta =
      this.poseClips[classId] ??
      (this.cache.json.get(classId + "-clips") as Record<string, Clip>);
    const clip = meta?.[action];
    if (
      !sprite ||
      !clip ||
      !this.anims.exists(classId + "-" + action) ||
      this.preferences.reducedMotion
    )
      return;
    if (
      hasPoseAtlas(classId) &&
      (action.endsWith("Up") || action.endsWith("Down"))
    )
      sprite.setFlipX(false);
    sprite
      .setOrigin(facingOriginX(clip.originX, sprite.flipX), clip.originY)
      .setScale(clip.scale)
      .play(classId + "-" + action);
  }
  idle(
    actor: Phaser.GameObjects.Container,
    classId: ActorArtId,
    previous = "idle",
  ) {
    if (hasPoseAtlas(classId)) {
      const action = classId === archerId ? archerIdle(previous) : "idle";
      const key = classId + "-" + action;
      if (this.anims.exists(key)) {
        if (this.preferences.reducedMotion) {
          const sprite = actor.getByName("sprite") as Phaser.GameObjects.Sprite;
          sprite
            .stop()
            .setTexture(key, 0)
            .setScale(1)
            .setOrigin(0.5, this.poseClips[classId][action].originY);
          if (action !== "idle") sprite.setFlipX(false);
        } else this.animate(actor, classId, action);
        return;
      }
    }
    if (
      this.preferences.reducedMotion ||
      !this.anims.exists(classId + "-idle")
    ) {
      const sprite = actor.getByName("sprite") as Phaser.GameObjects.Sprite;
      sprite.stop().setTexture(classId).setOrigin(0.5, 1);
      const height = hasDesign(classId) ? 70 : actorArt[classId].height;
      sprite.setDisplaySize((sprite.width / sprite.height) * height, height);
    } else this.animate(actor, classId, "idle");
  }
  constructor(
    snapshot: GameView,
    preferences: Preferences,
    private report: (status: string) => void,
    private onAnimationComplete: (revision: number) => void,
    private onFinalStrike: () => void,
    private onCameraChange: (ui: CameraUI) => void,
  ) {
    super("courtyard");
    this.snapshot = snapshot;
    this.preferences = preferences;
    const focus = initialFocusTile(
      snapshot.players.filter((p) => !p.crossed),
      snapshot.stage === 2 ? moonSanctuary.spawns : courtyardSpawns,
      snapshot.activePlayerId,
      snapshot.round,
    );
    this.initialCameraCenter = snapshot.dungeon
      ? {
          x: OFFSET + (TILE * snapshot.map.width) / 2,
          y: OFFSET + (TILE * snapshot.map.height) / 2,
        }
      : tileCenter(focus ?? { x: 0, y: 0 });
  }
  private inRoom(id: string) {
    // La plantilla de héroes se fija al iniciar. En mapas abiertos sí
    // pueden aparecer enemigos que aún no están en la escena.
    if (isHero(id)) return this.snapshot.players.some((p) => p.classId === id);
    return (
      (!this.snapshot.dungeon &&
        ![
          "varkhul",
          "host",
          "iron-warden",
          "lava-imp",
          "ash-miner",
          "ember-smith",
        ].includes(id)) ||
      this.snapshot.enemies.some((e) => e.archetypeId === id)
    );
  }
  preload() {
    this.load.on("loaderror", () =>
      this.report("No se pudieron cargar todos los gráficos."),
    );
    if (!this.snapshot.dungeon)
      this.load.image(
        "courtyard",
        this.snapshot.stage === 2
          ? moonSanctuary.image
          : "/assets/mapas/generated/courtyard.webp",
      );
    if (this.inRoom(archerId)) {
      preloadArcher(this);
      this.load.spritesheet(
        "goblin-arrow",
        `/assets/${actorRecipes.enemies["goblin-archer"].folder}/generated/projectile.png`,
        { frameWidth: 100, frameHeight: 100 },
      );
    }
    for (const layer of this.snapshot.stage === 2 || this.snapshot.dungeon
      ? []
      : treeLayers)
      this.load.image("tree-" + layer.id, `/assets/${layer.image}`);
    for (const id of Object.keys(actorArt) as (keyof typeof actorArt)[]) {
      if (!this.inRoom(id) || hasDesign(id)) continue;
      const recipe = actorArt[id];
      if (id in classes)
        this.load.image(id, classes[id as keyof typeof classes].portrait);
      else
        this.load.image(id, `/assets/${recipe.folder}/generated/portrait.png`);
      if (id === goblinId) continue;
      this.load.json(
        id + "-clips",
        `/assets/${recipe.folder}/generated/animations.json?v=${ART_VERSION}`,
      );
      if (id === archerId) continue;
      if (isHero(id)) {
        const art = heroArt[id];
        const actions = new Set(["idle", "walk", "walkUp", "walkDown"]);
        for (const action of Object.keys(art.attacks))
          actions.add(art.source(action).name);
        for (const action of actions)
          this.load.image(
            id + "-source-" + action,
            `/assets/${recipe.folder}/generated/${action}.png?v=${ART_VERSION}`,
          );
        continue;
      }
      for (const action of Object.keys(recipe.clips))
        this.load.spritesheet(
          id + "-" + action,
          `/assets/${recipe.folder}/generated/${action}.png?v=${ART_VERSION}`,
          { frameWidth: 256, frameHeight: 256 },
        );
    }
  }
  create() {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const id of [...this.impactVisuals.keys()])
        this.clearImpactVisual(id);
      for (const id of [...this.actorEffects.keys()]) this.clearActorEffect(id);
    });
    this.poseClips = {};
    if (this.inRoom(archerId)) this.poseClips[archerId] = prepareArcher(this);
    if (this.inRoom(goblinId)) this.poseClips[goblinId] = prepareGoblin(this);
    for (const art of Object.values(heroArt))
      if (this.inRoom(art.id)) this.poseClips[art.id] = prepareHero(this, art);
    for (const id of Object.keys(designs) as DesignId[])
      if (this.inRoom(id)) this.poseClips[id] = prepareEnemy(this, id);
    for (const id of new Set([
      ...Object.keys(actorArt),
      ...Object.keys(this.poseClips),
    ])) {
      const clips =
        this.poseClips[id] ??
        (this.cache.json.get(id + "-clips") as Record<string, Clip>);
      for (const [action, clip] of Object.entries(clips ?? {}))
        if (this.textures.exists(id + "-" + action))
          this.anims.create({
            key: id + "-" + action,
            frames: Array.from({ length: clip.count }, (_, frame) => ({
              key: id + "-" + action,
              frame,
              duration: Math.max(0, clip.delays[frame] - 1),
            })),
            frameRate: 1000,
            repeat: action.startsWith("idle") ? -1 : 0,
          });
    }
    const moon = this.snapshot.stage === 2;
    const scale = TILE / (moon ? moonSanctuary.tileSize : 16);
    if (this.snapshot.dungeon) drawDungeon(this, this.snapshot);
    else if (this.textures.exists("courtyard"))
      this.add
        .image(
          OFFSET - (moon ? 0 : 494 * scale),
          OFFSET - (moon ? 0 : 366 * scale),
          "courtyard",
        )
        .setOrigin(0, 0)
        .setScale(scale);
    for (const layer of moon || this.snapshot.dungeon ? [] : treeLayers) {
      if (!this.textures.exists("tree-" + layer.id)) continue;
      const image = this.add
        .image(
          OFFSET + (layer.left - 494) * (TILE / 16),
          OFFSET + (layer.top - 366) * (TILE / 16),
          "tree-" + layer.id,
        )
        .setOrigin(0, 0)
        .setScale(TILE / 16);
      image.setDepth(10 + (layer.footY - 366) / 16 - this.snapshot.map.minY);
    }
    this.ground = new FissureLayer(this.add.graphics());
    this.remains = this.add.graphics().setDepth(2);
    this.cones = this.add.graphics().setName("vision-cones");
    this.grid = this.add.graphics();
    this.highlights = this.add.graphics();
    this.signalLayer = this.add
      .graphics()
      .setDepth(80 + this.snapshot.map.height);
    this.decor = this.add.container(0, 0);
    if (this.snapshot.dungeon) {
      this.dungeonLayer = new DungeonLayer(this, this.snapshot, this.received);
      this.fallen = this.add.graphics().setDepth(46);
    }
    this.director = new TableCamera(
      this.cameras.main,
      this.game.canvas.parentElement!,
      this.snapshot,
      this.preferences,
      this.initialCameraCenter,
      this.onCameraChange,
    );
    this.ready = true;
    this.paint(this.snapshot, this.vision);
    if (this.dungeonLayer)
      this.director.introduce(this.dungeonLayer.introRemaining());
    this.report(
      this.snapshot.dungeon || this.textures.exists("courtyard")
        ? "ready"
        : "No se pudo cargar la imagen del mapa.",
    );
  }
  paint(state: GameView, vision = visionPlan(state.enemies)) {
    if (state !== this.snapshot) this.received = performance.now();
    this.snapshot = state;
    this.vision = vision;
    if (!this.ready) return;
    const speed = state.tactical && state.animationPending ? battleSpeed : 1;
    this.time.timeScale = speed;
    this.tweens.timeScale = speed;
    this.anims.globalTimeScale = speed;
    if (this.preferences.reducedMotion) {
      // The latest snapshot supplies the final HP. Ignore any scheduled
      // callbacks from the interrupted sequence, even if motion is restored.
      this.presentationEpoch++;
      this.pendingImpacts.clear();
      this.pendingFissure = undefined;
      for (const id of [...this.impactVisuals.keys()])
        this.clearImpactVisual(id);
      for (const id of [...this.actorEffects.keys()]) this.clearActorEffect(id);
      for (const done of this.visualJobs) done();
    }
    const grid = this.grid!;
    paintCones(this.cones!, state.enemies, vision);
    const epoch = this.presentationEpoch;
    const gridSignature = `${this.preferences.grid}:${state.map.minX}:${state.map.minY}:${state.map.width}:${state.map.height}`;
    if (gridSignature !== this.gridSignature) {
      this.gridSignature = gridSignature;
      grid.clear();
      if (this.preferences.grid) {
        grid.lineStyle(1, 0xd2ddbb, 0.21);
        for (
          let x = state.map.minX;
          x <= state.map.minX + state.map.width;
          x++
        ) {
          grid.lineBetween(
            OFFSET + x * TILE,
            OFFSET + state.map.minY * TILE,
            OFFSET + x * TILE,
            OFFSET + (state.map.minY + state.map.height) * TILE,
          );
        }
        for (
          let y = state.map.minY;
          y <= state.map.minY + state.map.height;
          y++
        ) {
          grid.lineBetween(
            OFFSET + state.map.minX * TILE,
            OFFSET + y * TILE,
            OFFSET + (state.map.minX + state.map.width) * TILE,
            OFFSET + y * TILE,
          );
        }
      }
    }
    const highlights = this.highlights!;
    highlights.clear();
    const signals = this.signalLayer!.clear();
    for (const mark of state.signals ?? []) {
      const { x, y } = tileCenter(mark);
      const color = { target: 0xffcd69, rally: 0x63efd1, danger: 0xff8275 }[
        mark.kind
      ];
      for (const [width, ink] of [
        [7, 0x081119],
        [4, color],
      ]) {
        signals.lineStyle(width, ink, 1);
        if (mark.kind === "target") {
          signals.strokeCircle(x, y, 30);
          for (const side of [-1, 1]) {
            signals.lineBetween(x + side * 24, y, x + side * 35, y);
            signals.lineBetween(x, y + side * 24, x, y + side * 35);
          }
        } else if (mark.kind === "danger") {
          signals.strokeTriangle(x, y - 32, x - 32, y + 27, x + 32, y + 27);
        } else {
          signals.strokeRect(x - 30, y - 30, 60, 60);
        }
      }
    }
    const scenerySignature = JSON.stringify([
      state.plan?.step === "position" && state.plan.moves,
      state.plan?.sprung,
      state.chests,
      state.zones,
      state.interactables,
    ]);
    if (scenerySignature !== this.scenerySignature) {
      this.scenerySignature = scenerySignature;
      this.decor!.removeAll(true);
      const label = (x: number, y: number, text: string, color = "#f5df9b") =>
        this.decor!.add(
          this.add
            .text(OFFSET + x * TILE + 35, OFFSET + y * TILE + 35, text, {
              fontFamily: "Pixel Operator",
              fontSize: "29px",
              color,
              stroke: "#102018",
              strokeThickness: 3,
            })
            .setOrigin(0.5),
        );
      // Una reserva confirmada es pública. El objetivo del ataque y las
      // trampas sin activar nunca viajan en la vista de la mesa.
      if (state.plan?.step === "position")
        for (const dest of state.plan.moves) {
          const hero = state.players.find((p) => p.id === dest.playerId);
          if (hero && (hero.x !== dest.x || hero.y !== dest.y))
            label(dest.x, dest.y, "J" + (hero.slot + 1), "#9bf8db");
        }
      for (const spent of state.plan?.sprung ?? [])
        label(spent.x, spent.y, "×", "#c19573");
      for (const chest of state.chests) {
        if (state.stage === 2) {
          addMoonSite(
            this.decor!,
            chest,
            "chest",
            !chest.opened
              ? "ready"
              : chest.pendingLoot || chest.lootId
                ? "pending"
                : "used",
          );
          continue;
        }
        const x = OFFSET + chest.x * TILE + 35,
          y = OFFSET + chest.y * TILE + 35,
          g = this.add.graphics();
        g.fillStyle(chest.opened ? 0x625338 : 0xb68b43).fillRoundedRect(
          x - 19,
          y - 13,
          38,
          28,
          3,
        );
        g.lineStyle(3, 0xead08a).lineBetween(x - 19, y - 2, x + 19, y - 2);
        g.fillStyle(0x202b20).fillRect(x - 3, y - 4, 6, 10);
        this.decor!.add(g);
      }
      for (const object of state.interactables) {
        if (state.stage === 2) {
          if (
            object.kind === "lotus" ||
            object.kind === "reviver" ||
            object.kind === "obelisk"
          )
            addMoonSite(
              this.decor!,
              object,
              object.kind,
              object.used ? "used" : "ready",
            );
          continue;
        }
        if (object.used && object.kind !== "pillar") continue;
        const x = OFFSET + object.x * TILE + 35;
        const y = OFFSET + object.y * TILE + 35;
        const g = this.add.graphics();
        if (object.kind === "pillar") {
          drawPillar(g.setPosition(x, y), object.used);
          this.decor!.add(g);
          continue;
        }
        g.fillStyle(
          object.kind === "plant"
            ? 0x7dbb68
            : object.kind === "reviver"
              ? 0x82bce5
              : 0x9ab7b0,
        ).fillCircle(x, y, 13);
        g.lineStyle(2, 0xf3eab8).strokeCircle(x, y, 13);
        this.decor!.add(g);
        label(
          object.x,
          object.y,
          object.kind === "plant" ? "✿" : object.kind === "reviver" ? "✚" : "✦",
        );
      }
      for (const zone of state.zones) {
        if (state.stage === 2) {
          if (zone.kind === "fountain")
            addMoonSite(this.decor!, zone, "fountain");
          continue;
        }
        const x = OFFSET + zone.x * TILE + 35,
          y = OFFSET + zone.y * TILE + 35,
          g = this.add.graphics();
        g.lineStyle(
          2,
          zone.kind === "exit" ? 0xddc982 : 0x77cab4,
          0.9,
        ).strokeCircle(x, y, 23);
        this.decor!.add(g);
        label(
          zone.x,
          zone.y,
          zone.kind === "exit" ? "◇" : "✧",
          zone.kind === "exit" ? "#ead794" : "#8ee3d0",
        );
      }
    }
    const active = state.players.find((p) => p.id === state.activePlayerId);
    if (state.plan?.step === "position") {
      for (const dest of state.plan.moves) {
        const { x, y } = tileCenter(dest);
        highlights
          .lineStyle(3, 0x9bf8db, 1)
          .strokeRoundedRect(x - 27, y - 27, 54, 54, 3);
      }
    }
    if (active && (!state.plan || state.plan.step === "resolve")) {
      highlights
        .lineStyle(3, 0xf1d48d, 1)
        .strokeRoundedRect(
          OFFSET + active.x * TILE + 2,
          OFFSET + active.y * TILE + 2,
          66,
          66,
          5,
        );
    }
    const visible = new Set<string>();
    const freshEvents = this.initialized
      ? state.events.filter(
          (event) =>
            !this.seen.has(event.id) &&
            (event.kind !== "REVIVE" ||
              !state.dungeon ||
              (state.animationPending &&
                event.id.startsWith(`${state.id}:${state.revision}:`))),
        )
      : [];
    const rescue =
      state.dungeon && freshEvents.find((e) => e.kind === "REVIVE");
    if (!this.preferences.reducedMotion)
      for (const cue of freshEvents) {
        if (
          !cue.targetId ||
          (cue.kind !== "HAZARD" &&
            cue.kind !== "OPPORTUNITY" &&
            cue.kind !== "TRAP")
        )
          continue;
        const victim = this.actors.get(cue.targetId);
        if (!victim) continue;
        if (cue.kind === "HAZARD")
          tacticalImpact(this, victim, cue.kind, cue.amount);
        else
          this.time.delayedCall(
            movementStepMs * (cue.kind === "TRAP" ? 1 : 0.66),
            () => {
              if (victim.active && epoch === this.presentationEpoch)
                tacticalImpact(this, victim, cue.kind, cue.amount);
            },
          );
      }
    const { byAttack, splash, combos, impactsFor } =
      passiveImpacts(freshEvents);
    const playCue = (sound: TableSoundKind, delay = 0) => {
      if (!this.preferences.tableSound || !this.preferences.volume) return;
      if (!delay) playTableSound(sound, this.preferences);
      else
        this.time.delayedCall(delay, () => {
          if (epoch === this.presentationEpoch)
            playTableSound(sound, this.preferences);
        });
    };
    const bindings = freshEvents.filter((e) => e.kind === "BIND_SPIRIT");
    if (freshEvents.length) {
      if (!this.preferences.reducedMotion)
        playSpirits(
          this,
          state,
          freshEvents.filter((e) => e.kind !== "BIND_SPIRIT"),
        );
      this.resultCue = resultSound(freshEvents);
      boardAudio(
        freshEvents.filter((e) => !splash.has(e.id)),
        state,
      ).forEach((sound, i) => playCue(sound, i * 140));
    }
    const pulls = this.preferences.reducedMotion
      ? []
      : freshEvents.filter((e) => e.kind === "PULL" && e.path?.length === 2);
    if (!state.fissure || this.preferences.reducedMotion)
      this.pendingFissure = undefined;
    else {
      const cast = freshEvents.find(
        (event) =>
          event.kind === "ATTACK" &&
          event.ability === "ultimate" &&
          event.actorId === state.fissure?.sourceId &&
          event.path?.length,
      );
      if (cast) this.pendingFissure = cast.id;
    }
    if (!this.pendingFissure) this.ground?.set(state.fissure);
    const periodicDamage = new Map<string, number>();
    for (const event of freshEvents) {
      if (
        event.kind === "STATUS_DAMAGE" &&
        event.targetId &&
        event.amount &&
        !splash.has(event.id)
      ) {
        periodicDamage.set(
          event.targetId,
          (periodicDamage.get(event.targetId) ?? 0) + event.amount,
        );
      }
    }
    const freshImpacts = freshEvents.filter(isBoardAttack).flatMap(impactsFor);
    const lastImpact = new Map<string, string>();
    for (const event of freshImpacts) {
      const targetId = event.targetId;
      if (!targetId) continue;
      lastImpact.set(targetId, event.id);
      this.pendingImpacts.set(
        targetId,
        (this.pendingImpacts.get(targetId) ?? 0) + 1,
      );
    }
    const movementDurations = new Map<string, number>();
    let enemySteps = false;
    let partyStep = false;
    let cameraDuration = 0;
    const present = state.players.filter((p) => !p.crossed);
    for (const entity of [...present, ...state.enemies]) {
      visible.add(entity.id);
      const player = "classId" in entity;
      let actor = this.actors.get(entity.id);
      if (!actor) {
        actor = this.add.container(0, 0);
        if (player) {
          const image = this.add
            .sprite(0, 25, entity.classId)
            .setName("sprite")
            .setOrigin(0.5, 1);
          const height = actorArt[entity.classId].height;
          image.setDisplaySize((image.width / image.height) * height, height);
          actor.add(image);
          this.idle(actor, entity.classId);
        } else if (
          hasPoseAtlas(entity.archetypeId) &&
          this.textures.exists(entity.archetypeId + "-idle")
        ) {
          const image = this.add
            .sprite(0, 25, entity.archetypeId + "-idle", 0)
            .setName("sprite");
          actor.add(image);
          this.idle(actor, entity.archetypeId);
        } else {
          const visual = this.add.container(0, 0).setName("impact-visual");
          const boss = entity.archetypeId === "final-boss";
          if (boss) {
            const crown = this.add.graphics();
            drawGoblinKing(crown);
            visual.add(crown);
          }
          visual.add(
            this.add
              .circle(0, -5, 19, boss ? 0x77a83a : 0x943e43)
              .setStrokeStyle(2, boss ? 0xb5d968 : 0xe9a49a)
              .setName("fallback-body"),
          );
          if (boss) {
            const face = this.add.graphics();
            face.fillStyle(0x262119).fillRoundedRect(-12, 0, 24, 7, 3);
            for (const side of [-1, 1]) {
              face.fillStyle(0xffdc53).fillCircle(side * 8, -8, 5);
              face.fillStyle(0x262119).fillCircle(side * 7, -8, 2);
              face
                .lineStyle(4, 0x262119)
                .lineBetween(side * 14, -15, side * 2, -10);
              face
                .fillStyle(0xfff8dc)
                .fillTriangle(side * 11, 6, side * 6, 6, side * 10, -4);
            }
            visual.add(face);
          } else
            visual.add(
              this.add
                .text(0, -5, "✦", {
                  fontSize: "25px",
                  color: "#ffe3ca",
                })
                .setName("fallback-symbol")
                .setOrigin(0.5),
            );
          visual.add(
            this.add
              .text(0, 12, "▶", { fontSize: "12px", color: "#ffe3ca" })
              .setName("facing")
              .setOrigin(0.5),
          );
          actor.add(visual);
        }
        if (
          !player &&
          state.abyss &&
          state.abyss.wave % 25 === 0 &&
          entity.id === state.enemies[0]?.id
        ) {
          // Sello bajo el soberano y dos astas rúnicas a los lados de la pose.
          const seal = this.add.graphics();
          const hue =
            state.stage === 1
              ? 0xf36b54
              : state.stage === 2
                ? 0xb68cff
                : 0x55f5ce;
          seal.fillStyle(0x100d1e, 0.8).fillEllipse(0, 13, 62, 20);
          seal.lineStyle(2, hue).strokeEllipse(0, 13, 59, 17);
          for (const side of [-1, 1]) {
            for (let i = 0; i < 7; i++) {
              seal
                .fillStyle(hue, 0.92)
                .fillRect(
                  side * (29 - Math.abs(i - 3) * 2) - 2,
                  -32 + i * 5,
                  4,
                  6,
                );
            }
            seal
              .fillStyle(0xffeda3)
              .fillRect(20 * side - 2, -37, 4, 6)
              .fillRect(side * 18 - 3, 10, 6, 6);
          }
          actor.addAt(seal, 0);
        }
        this.captions.set(
          entity.id,
          this.add
            .text(
              OFFSET + entity.x * TILE + 35,
              OFFSET + entity.y * TILE + 59,
              player
                ? travelerName(entity, state.players.length, true)
                : entity.archetypeId === "host"
                  ? "Anfitrión"
                  : (entity.role && entity.archetypeId === "goblin-archer"
                      ? "Arquero"
                      : entity.name.split(" ")[0].replace(/,$/, "")) +
                    (entity.name.match(/ ·( \d+)$/)?.[1] ?? ""),
              {
                fontFamily: "Pixel Operator",
                fontSize: state.dungeon?.formation ? "14px" : "16px",
                color: "#fff8dc",
                stroke: "#101820",
                strokeThickness: 4,
              },
            )
            .setDepth(60 + state.map.height)
            .setOrigin(0.5),
        );
        this.actors.set(entity.id, actor);
        actor.setPosition(
          OFFSET + entity.x * TILE + 35,
          OFFSET + entity.y * TILE + 30,
        );
      }
      // Las celdas miden 70 px. Reservar el pie para los PV y la leyenda,
      // también cuando un guardado clásico cruza a la siguiente sala.
      if (state.dungeon?.formation) {
        actor.setScale(
          player
            ? 0.48
            : entity.role === "boss"
              ? 0.78
              : entity.role === "tank"
                ? 0.5
                : 0.56,
        );
      }
      if (player && state.players.length > 4) {
        // En columnas apretadas, la insignia de turno deja libre la cara
        // del compañero de abajo. La placa superior conserva el nombre.
        const stacked =
          !state.dungeon?.formation &&
          state.players.some(
            (p) =>
              p.hp > 0 &&
              !p.crossed &&
              p.x === entity.x &&
              p.y === entity.y + 1,
          );
        const label = this.captions.get(entity.id);
        const text = stacked
          ? "J" + (entity.slot + 1)
          : travelerName(entity, state.players.length, true);
        if (label && label.text !== text) {
          label.setText(text).setOrigin(stacked ? 1.4 : 0.5, 0.5);
        }
      }
      const x = OFFSET + entity.x * TILE + 35,
        y = OFFSET + entity.y * TILE + 30;
      const previous = this.positions.get(entity.id);
      this.positions.set(entity.id, { x: entity.x, y: entity.y });
      // Si la casilla estaba ocupada, el aliado se levanta directamente en
      // el destino elegido por el servidor, sin caminar desde el suelo.
      if (player && rescue?.targetId === entity.id && rescue.amount) {
        actor.setPosition(x, y);
        playRevive(
          this,
          actor,
          rescue.amount,
          this.preferences.reducedMotion,
          () => epoch === this.presentationEpoch,
          this.preferences.reducedMotion ? undefined : this.beginVisual(),
        );
      } else if (
        previous &&
        (previous.x !== entity.x || previous.y !== entity.y) &&
        !pulls.some((p) => p.targetId === entity.id)
      ) {
        const artId = player
          ? entity.classId
          : hasPoseAtlas(entity.archetypeId) && actor.getByName("sprite")
            ? entity.archetypeId
            : null;
        const clips = artId
          ? (this.poseClips[artId] ??
            (hasDesign(artId) ? null : actorArt[artId].clips))
          : null;
        const walkAction =
          entity.y < previous.y && clips && "walkUp" in clips
            ? "walkUp"
            : entity.y > previous.y && clips && "walkDown" in clips
              ? "walkDown"
              : clips && "walk" in clips
                ? "walk"
                : "idle";
        const moveDuration = movementStepMs;
        if (
          (player &&
            (state.tactical
              ? !partyStep
              : entity.id === state.activePlayerId) &&
            !freshEvents.some(
              (e) => e.targetId === entity.id && e.kind === "PULL",
            )) ||
          (!player && !enemySteps)
        ) {
          if (!player) enemySteps = true;
          else partyStep = true;
          const sound = stepSound(player ? entity.classId : entity.archetypeId);
          playCue(sound);
          if (!this.preferences.reducedMotion && sound !== "glide")
            playCue(sound, moveDuration / 2);
        }
        movementDurations.set(entity.id, moveDuration);
        if (entity.id === state.activePlayerId) cameraDuration = moveDuration;
        this.face(actor, previous.x, entity.x);
        if (artId) {
          if (hasPoseAtlas(artId) && this.preferences.reducedMotion)
            this.idle(actor, artId, walkAction);
          else this.animate(actor, artId, walkAction);
          const sprite = actor.getByName("sprite") as Phaser.GameObjects.Sprite;
          if (
            walkAction !== "idle" &&
            sprite.anims.isPlaying &&
            sprite.anims.currentAnim?.key === artId + "-" + walkAction
          ) {
            const clipDone = this.beginVisual();
            sprite.once("animationcomplete", () => {
              this.idle(actor!, artId, walkAction);
              clipDone();
            });
          }
        }
        if (
          player &&
          entity.classId === "warrior" &&
          walkAction === "idle" &&
          !this.preferences.reducedMotion
        ) {
          const sprite = actor.getByName("sprite");
          this.tweens.killTweensOf(sprite);
          this.tweens.add({
            targets: sprite,
            y: 19,
            duration: 200,
            yoyo: true,
            repeat: 4,
            onComplete: () => {
              (sprite as Phaser.GameObjects.Sprite).y = 25;
            },
          });
        }
        this.tweens.killTweensOf(actor);
        const done = this.beginVisual();
        const blink =
          artId === "moon-specter" && !this.preferences.reducedMotion;
        this.tweens.add({
          targets: actor,
          ...(blink
            ? {
                alpha: 0,
                yoyo: true,
                onYoyo: () => {
                  actor!.setPosition(x, y);
                  this.setActorDepth(actor!);
                },
              }
            : { x, y }),
          duration: this.preferences.reducedMotion
            ? 0
            : blink
              ? moveDuration / 2
              : moveDuration,
          onUpdate: () => this.setActorDepth(actor!),
          onComplete: () => {
            this.setActorDepth(actor!);
            done();
            if (player) {
              const sprite = actor!.getByName(
                "sprite",
              ) as Phaser.GameObjects.Sprite;
              const key = sprite.anims.currentAnim?.key ?? "";
              if (!sprite.anims.isPlaying || key.endsWith("-idle"))
                this.idle(actor!, entity.classId);
            }
          },
          ease: "Sine.easeOut",
        });
      }
      if (player && this.preferences.reducedMotion)
        this.idle(actor, entity.classId);
      const atlasId = player ? entity.classId : entity.archetypeId;
      if (hasPoseAtlas(atlasId)) {
        const sprite = actor.getByName(
          "sprite",
        ) as Phaser.GameObjects.Sprite | null;
        // Al cambiar la preferencia, conservar la dirección y dejar que
        // cualquier acción pendiente complete sus callbacks de impacto.
        if (
          sprite?.texture.key.startsWith(atlasId + "-idle") &&
          sprite.anims.isPlaying === this.preferences.reducedMotion
        )
          this.idle(
            actor,
            atlasId,
            sprite.texture.key.slice(atlasId.length + 1),
          );
      }
      if (!(previous && (previous.x !== entity.x || previous.y !== entity.y))) {
        const facing =
          !player &&
          (vision.watchers.get(entity.id)?.facing ??
            (state.plan?.step !== "resolve" &&
              state.field?.threats.find((t) => t.enemyId === entity.id)
                ?.facing));
        if (facing) {
          if (facing === "W" || facing === "E")
            this.face(actor, 0, facing === "W" ? -1 : 1);
        } else {
          const opponents = player ? state.enemies : present;
          const nearest = opponents
            .filter((opponent) => opponent.hp > 0 && opponent.x !== entity.x)
            .sort(
              (a, b) =>
                (a.y === entity.y ? 0 : 100) +
                Math.abs(a.x - entity.x) +
                Math.abs(a.y - entity.y) -
                ((b.y === entity.y ? 0 : 100) +
                  Math.abs(b.x - entity.x) +
                  Math.abs(b.y - entity.y)),
            )[0];
          if (
            nearest &&
            (player || entity.archetypeId !== archerId || !previous)
          )
            this.face(actor, entity.x, nearest.x);
        }
      }
      this.setActorDepth(actor);
      const previousHp = this.displayedHp.get(entity.id);
      const periodic = periodicDamage.get(entity.id) ?? 0;
      if (periodic && !this.preferences.reducedMotion)
        showPeriodicDamage(this, actor, periodic, 101 + state.map.height);
      // Poison may resolve just before an enemy attacks the same player.
      const pending = this.pendingImpacts.has(entity.id);
      if (player && (!pending || this.preferences.reducedMotion))
        updatePassiveAura(this, actor, entity, this.preferences.reducedMotion);
      const shownHp =
        pending && previousHp !== undefined
          ? Math.max(0, previousHp - periodic)
          : entity.hp;
      actor.setAlpha(shownHp <= 0 ? (player ? 0.25 : 0) : 1);
      const maxHp = player ? entity.stats.maxHp : entity.maxHp;
      const previousMaxHp = this.displayedMaxHp.get(entity.id);
      this.displayedHp.set(entity.id, shownHp);
      this.displayedMaxHp.set(entity.id, maxHp);
      if (
        previousHp !== shownHp ||
        previousMaxHp !== maxHp ||
        !actor.getByName("health")
      )
        this.drawHealth(actor, entity, shownHp);
      if (state.selectedTarget === entity.id) {
        highlights.lineStyle(2, 0xe88c7d, 0.95).strokeCircle(x, y, 29);
      }
    }
    // Keep expired effects independent of the slower health bar animation.
    if (this.remains)
      drawRemains(this.remains, state.enemies, this.displayedHp);
    if (this.fallen) drawFallen(this.fallen, state, this.displayedHp);
    this.syncMarkers(true);
    for (const enemy of state.enemies) {
      const actor = this.actors.get(enemy.id);
      if (!actor) continue;
      const above = (p: { x: number; y: number }) =>
        p.x === enemy.x && p.y === enemy.y - 1;
      updateVisionMarker(
        this,
        actor,
        vision.watchers.get(enemy.id),
        this.healthOffset(enemy),
        present.some(above) || state.enemies.some(above),
      );
    }
    this.director?.sync(
      state,
      this.preferences,
      cameraDuration / speed,
      freshEvents.some((e) => e.kind === "LUNAR_PHASE"),
    );
    const stagedHp = new Map<string, number>();
    let attackDelay = movementDurations.size ? movementStepMs : 0;
    for (const [index, event] of state.events.entries()) {
      if (this.seen.has(event.id)) continue;
      this.seen.add(event.id);
      if (event.kind === "STATUS_DAMAGE" || event.kind === "STATUS_APPLIED")
        continue;
      if (
        this.initialized &&
        ["DICE", "ATTACK_D20", "ATTACK_MISS_ROLL", "ATTACK_D6"].includes(
          event.kind,
        )
      ) {
        const rollDuration =
          event.kind === "DICE"
            ? diceTimings.d6
            : event.kind === "ATTACK_D6" && event.dice?.length !== 2
              ? diceTimings.d6 + combatPresentation.rollResultMs
              : diceTimings.d20 + combatPresentation.rollResultMs;
        if (event.kind === "ATTACK_MISS_ROLL")
          playCue(
            event.outcome === "dodge" ? "dodge" : "miss",
            this.preferences.reducedMotion ? 0 : diceTimings.d20,
          );
        if (!this.preferences.reducedMotion) {
          const done = this.beginVisual();
          if (event.kind === "ATTACK_MISS_ROLL") {
            const from = state.players.find((p) => p.id === event.actorId);
            const target = state.enemies.find((e) => e.id === event.targetId);
            if (from && target)
              this.director?.attack(
                {
                  actor: from.classId,
                  from,
                  targets: [target],
                  path: [],
                  ability: event.ability ?? "basic",
                  duration: rollDuration / speed,
                  hit: false,
                },
                true,
              );
          }
          const dodgeDelay = rollDodgeDelay(event, rollDuration);
          if (dodgeDelay === undefined)
            this.time.delayedCall(rollDuration, done);
          else
            this.time.delayedCall(dodgeDelay, () => {
              const source = event.actorId && this.actors.get(event.actorId);
              const target = event.targetId && this.actors.get(event.targetId);
              if (!source || !target || epoch !== this.presentationEpoch)
                return done();
              playDodge(
                this,
                source,
                target,
                impactLabel(event),
                100 + state.map.height,
                rollDuration - dodgeDelay,
                () => this.preferences.reducedMotion,
                done,
              );
            });
        }
        if (delaysAttack(event)) attackDelay += rollDuration;
        continue;
      }
      if (["ATTACK_D20", "ATTACK_MISS_ROLL", "ATTACK_D6"].includes(event.kind))
        continue;
      if (this.initialized && event.kind === "EQUIP") {
        if (event.actorId) {
          const actor = this.actors.get(event.actorId);
          if (actor) this.showActorEffect(event.actorId, actor, "equip");
        }
        continue;
      }
      if (this.initialized && event.kind === "HEAL") {
        if (event.source === "POTION" && event.actorId) {
          const actor = this.actors.get(event.actorId);
          if (actor) this.showActorEffect(event.actorId, actor, "potion");
        }
        continue;
      }
      if (!this.initialized || !event.actorId) continue;
      const actor = this.actors.get(event.actorId);
      const player = state.players.find((p) => p.id === event.actorId);
      if (!actor) continue;
      if (
        event.kind === "BOSS_POWER" &&
        event.actorId === "final-boss" &&
        !event.targetId
      ) {
        const guards = state.enemies.flatMap((e) => {
          const guard = this.actors.get(e.id);
          return e.id !== event.actorId && e.hp > 0 && guard ? [guard] : [];
        });
        playCue("crown-call");
        if (!this.preferences.reducedMotion && guards.length)
          royalHex(
            this,
            actor,
            guards,
            100 + state.map.height,
            () =>
              epoch === this.presentationEpoch &&
              !this.preferences.reducedMotion,
          );
        continue;
      }
      const ward =
        event.kind === "CONSECRATED_IMPACT" && player?.classId === "paladin";
      if (!ward && !isBoardAttack(event)) continue;
      const hits = ward
        ? []
        : castTargets(state.events, index).flatMap((hit) => {
            if (hit !== event && this.seen.has(hit.id)) return [];
            this.seen.add(hit.id);
            return impactsFor(hit);
          });
      const attacker = state.enemies.find(
        (enemy) => enemy.id === event.actorId,
      );
      const from = player ?? attacker;
      const enemyArtId = attacker?.archetypeId;
      const impacts = hits.flatMap((hit) => {
        const target = hit.targetId && this.actors.get(hit.targetId);
        const entity =
          state.players.find((item) => item.id === hit.targetId) ??
          state.enemies.find((item) => item.id === hit.targetId);
        if (!target || !entity) return [];
        const beforeHp =
          stagedHp.get(entity.id) ??
          this.displayedHp.get(entity.id) ??
          entity.hp;
        // The same phase can grant max HP and heal a hero on level-up.
        const afterHp =
          lastImpact.get(entity.id) === hit.id
            ? entity.hp
            : Math.max(0, beforeHp - (hit.amount ?? 0));
        stagedHp.set(entity.id, afterHp);
        return [{ hit, target, entity, afterHp }];
      });
      const pull =
        event.kind === "ENEMY"
          ? pulls.find(
              (p) =>
                p.actorId === event.actorId && p.targetId === event.targetId,
            )
          : undefined;
      const beforePull = pulls.find(
        (p) => p.targetId === event.targetId && state.events.indexOf(p) > index,
      )?.path?.[0];
      const entity = ward ? player : (beforePull ?? impacts[0]?.entity);
      if (!entity) continue;
      const ability = ward ? "special" : (event.ability ?? "basic");
      const classId =
        player?.classId ??
        (enemyArtId && hasPoseAtlas(enemyArtId) ? enemyArtId : null);
      const timing = impactTiming(event.kind);
      const criticalCast = hits.some(
        (hit) => hit.outcome === "critical" && isDamagingImpact(hit),
      );
      const duration =
        event.kind === "COUNTER"
          ? timing.flight
          : classId && classId in actorRecipes.enemies
            ? animationTimings[classId as keyof typeof actorRecipes.enemies]
                .basic
            : player
              ? animationTimings[player.classId][ability]
              : 1100;
      const startAttack = () => {
        if (!actor.active || epoch !== this.presentationEpoch) return;
        for (const cue of attackAudio(
          player?.classId ?? enemyArtId ?? "",
          event.kind === "COUNTER" ? "counter" : ability,
          duration,
          this.preferences.reducedMotion,
        ))
          playCue(cue.sound, cue.at);
        if (from)
          this.director?.attack({
            from,
            actor: player?.classId ?? attacker?.archetypeId ?? "",
            ability,
            // El director recibe delta real, a diferencia del reloj de Phaser.
            duration: duration / speed,
            phase: attacker?.lunarPhase,
            targets: ward
              ? present.filter(
                  (p) =>
                    p.hp > 0 &&
                    Math.max(Math.abs(p.x - from.x), Math.abs(p.y - from.y)) <=
                      1,
                )
              : [
                  entity,
                  ...impacts.slice(1).map((i) => i.entity),
                  ...(pull?.path ?? []),
                ],
            path: event.path ?? [],
            hit: ward || hits.some((hit) => isDamagingImpact(hit)),
          });
        if (from) this.face(actor, from.x, entity.x);
        const flight =
          enemyArtId && from
            ? flightPlan(enemyArtId, from, entity, duration)
            : undefined;
        const action =
          classId === goblinId && from
            ? goblinAction(from, entity)
            : (flight?.action ?? ability);
        const revealFissure = () => {
          if (this.pendingFissure !== event.id) return;
          this.pendingFissure = undefined;
          this.ground?.set(this.snapshot.fissure);
        };
        const show = () => {
          if (epoch !== this.presentationEpoch) return;
          if (event.kind === "MISS")
            playCue(event.outcome === "dodge" ? "dodge" : "miss");
          else if (impacts.some((i) => isDamagingImpact(i.hit))) {
            playCue(
              impacts.some((i) => i.hit.outcome === "critical")
                ? "critical"
                : "damage",
            );
            if (impacts.some((i) => i.afterHp === 0)) playCue("fall", 80);
          }
          if (pull) playCue("pull");
          if (event.kind === "ATTACK" && !this.preferences.reducedMotion) {
            if (classId === "necromancer" && bindings.length)
              playSpirits(this, state, bindings.splice(0));
            for (const hit of hits) {
              const combo = combos.get(hit.id);
              if (combo) playCombo(this, state, combo.cue, combo.damage);
            }
          }
          if (
            event.kind === "ATTACK" &&
            (classId === "druid" || classId === "bard")
          ) {
            for (const benefit of freshEvents) {
              if (
                benefit.actorId !== event.actorId ||
                !benefit.targetId ||
                !(benefit.kind === "HEAL" || benefit.kind === "RESOURCE") ||
                !benefit.amount
              )
                continue;
              const recipient = this.actors.get(benefit.targetId);
              if (!recipient) continue;
              const healing = benefit.kind === "HEAL";
              this.showActorEffect(
                benefit.targetId,
                recipient,
                healing ? "potion" : "equip",
              );
              const label = this.add
                .text(0, -82, "+" + benefit.amount + (healing ? " PV" : " ♫"), {
                  fontFamily: "Pixel Operator",
                  fontSize: "19px",
                  color: healing ? "#72ffbf" : "#ffca6a",
                  stroke: "#142321",
                  strokeThickness: 4,
                })
                .setOrigin(0.5);
              recipient.add(label);
              this.time.delayedCall(1050, () => label.destroy());
            }
          }
          const passive = impacts.find((i) => byAttack.get(i.hit.id)?.cue);
          if (passive)
            playCue(
              byAttack.get(passive.hit.id)?.cue?.kind === "GUARD"
                ? "guard"
                : "reaction",
            );
          revealFissure();
          if (!this.heroCasts) this.syncMarkers();
          for (const impact of impacts) {
            if (
              impact.hit.kind === "ENEMY" &&
              !this.preferences.reducedMotion &&
              freshEvents.some(
                (cue) =>
                  cue.kind === "BLOCK" &&
                  cue.actorId === impact.hit.actorId &&
                  cue.targetId === impact.hit.targetId,
              )
            )
              tacticalImpact(this, impact.target, "BLOCK");
            const cue = byAttack.get(impact.hit.id)?.cue;
            const source = cue?.actorId && this.actors.get(cue.actorId);
            if (cue && source)
              showPassiveImpact(
                this,
                cue,
                source,
                impact.target,
                103 + state.map.height,
                () => this.preferences.reducedMotion,
              );
            this.showImpact(
              impact.hit,
              impact.target,
              impact.entity,
              impact.afterHp,
              from,
            );
            if (
              impact.hit === event &&
              pull?.path &&
              !this.preferences.reducedMotion
            ) {
              const dest = tileCenter(pull.path[1]);
              this.tweens.add({
                targets: impact.target,
                x: dest.x,
                y: dest.y - 5,
                duration: 280,
                ease: "Sine.easeOut",
                onUpdate: () => this.setActorDepth(impact.target),
                onComplete: this.beginVisual(),
              });
            }
          }
        };
        if (event.kind === "COUNTER") {
          if (!player || this.preferences.reducedMotion) return show();
          const done = this.beginVisual();
          playCounter(
            this,
            player.classId,
            actor,
            impacts[0].target,
            102 + state.map.height,
            duration,
            () => this.preferences.reducedMotion,
            () => {
              show();
              done();
            },
          );
          return;
        }
        const sprite = actor.getByName(
          "sprite",
        ) as Phaser.GameObjects.Sprite | null;
        if (
          classId &&
          isHero(classId) &&
          sprite &&
          from &&
          !this.preferences.reducedMotion
        ) {
          const done = this.beginVisual();
          this.heroCasts++;
          this.syncMarkers();
          playHeroAttack(
            this,
            heroArt[classId],
            sprite,
            action,
            tileCenter(from),
            tileCenter(entity),
            102 + state.map.height,
            duration,
            Boolean(event.path?.length) ||
              hits.some((hit) => isDamagingImpact(hit)),
            () => this.preferences.reducedMotion,
            show,
            () => {
              if (actor.active) this.idle(actor, classId);
              this.heroCasts--;
              this.syncMarkers();
              done();
            },
            event.path?.map(tileCenter),
            revealFissure,
            criticalCast,
          );
          return;
        }
        if (
          classId &&
          hasDesign(classId) &&
          sprite &&
          from &&
          !this.preferences.reducedMotion
        ) {
          playEnemyAttack(
            this,
            sprite,
            classId,
            tileCenter(from),
            tileCenter(entity),
            102 + state.map.height,
            duration,
            isDamagingImpact(event),
            () => this.preferences.reducedMotion,
            show,
            this.beginVisual(),
            attacker?.lunarPhase ??
              (attacker && attacker.hp * 2 <= attacker.maxHp ? 2 : 1),
            criticalCast,
          );
          return;
        }
        if (
          classId &&
          sprite &&
          !this.preferences.reducedMotion &&
          this.anims.exists(classId + "-" + action)
        ) {
          const done = this.beginVisual();
          const finishSlash =
            classId === goblinId && from
              ? launchGoblinSlash(
                  this,
                  tileCenter(from),
                  tileCenter(entity),
                  102 + state.map.height,
                  isDamagingImpact(event),
                  () => this.preferences.reducedMotion,
                  criticalCast,
                )
              : undefined;
          const land =
            flight && from
              ? launchProjectile(
                  this,
                  flight,
                  tileCenter(from),
                  tileCenter(entity),
                  102 + state.map.height,
                  actor.depth,
                  () => this.preferences.reducedMotion,
                  criticalCast,
                )
              : undefined;
          sprite.once("animationcomplete", () => {
            finishSlash?.();
            land?.(isDamagingImpact(event, this.preferences.reducedMotion));
            show();
            this.idle(actor, classId, action);
            done();
          });
          this.animate(actor, classId, action);
        } else if (!this.preferences.reducedMotion) {
          const done = this.beginVisual();
          this.time.delayedCall(duration, () => {
            show();
            done();
          });
        } else {
          if (classId && hasPoseAtlas(classId))
            this.idle(actor, classId, action);
          show();
        }
      };
      const delay = attackDelay;
      attackDelay += duration + timing.display;
      if (delay && !this.preferences.reducedMotion) {
        const done = this.beginVisual();
        this.time.delayedCall(delay, () => {
          startAttack();
          done();
        });
      } else startAttack();
    }
    this.initialized = true;
    this.finishPresentation();
    for (const [id, actor] of this.actors)
      if (!visible.has(id)) {
        this.clearImpactVisual(id);
        this.clearActorEffect(id);
        actor.destroy();
        this.actors.delete(id);
        this.captions.get(id)?.destroy();
        this.captions.delete(id);
        this.positions.delete(id);
        this.displayedHp.delete(id);
        this.displayedMaxHp.delete(id);
        this.pendingImpacts.delete(id);
      }
    const currentEvents = new Set(state.events.map((event) => event.id));
    for (const id of this.seen)
      if (!currentEvents.has(id)) this.seen.delete(id);
  }
}
export default function GameBoard({
  onFinalStrike,
  game,
  visionView = game,
  preferences,
  onAnimationComplete,
}: {
  game: GameView;
  visionView?: GameView;
  preferences: Preferences;
  onAnimationComplete: (revision: number) => void;
  onFinalStrike: () => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("loading");
  const [showCones, setShowCones] = useState(true);
  const [cameraUI, setCameraUI] = useState<CameraUI>({
    view: "auto",
    markers: [],
  });
  const vision = useMemo(
    () => visionPlan(visionView.enemies),
    [visionView.enemies],
  );
  const host = useRef<HTMLDivElement>(null),
    scene = useRef<Courtyard | null>(null);
  useEffect(() => {
    if (!host.current) return;
    setStatus("loading");
    let mounted = true;
    const level = new Courtyard(
      game,
      preferences,
      (status) => {
        if (mounted) setStatus(status);
      },
      onAnimationComplete,
      onFinalStrike,
      (ui) => {
        if (mounted) setCameraUI(ui);
      },
    );
    scene.current = level;
    const unbind = bindCamera(host.current, () => level.director);
    const engine = new Phaser.Game({
      type: Phaser.AUTO,
      parent: host.current,
      width: host.current.clientWidth,
      height: host.current.clientHeight,
      backgroundColor: "#101b16",
      pixelArt: true,
      scene: level,
      scale: { mode: Phaser.Scale.RESIZE },
      audio: { noAudio: true },
    });
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const width = Math.round(entry.contentRect.width);
      const height = Math.round(entry.contentRect.height);
      if (width && height) {
        engine.scale.resize(width, height);
        level.director?.resize();
      }
    });
    observer.observe(host.current);
    const timeout = window.setTimeout(() => {
      if (!level.ready) setStatus("El tablero está tardando en cargar.");
    }, 15000);
    return () => {
      mounted = false;
      unbind();
      observer.disconnect();
      window.clearTimeout(timeout);
      engine.destroy(true);
      scene.current = null;
    };
  }, [attempt]);
  useEffect(() => {
    if (scene.current) {
      scene.current.preferences = preferences;
      scene.current.paint(game, vision);
    }
  }, [game, preferences, vision, attempt]);
  useEffect(() => {
    scene.current?.cones?.setVisible(showCones);
  }, [showCones, status]);
  return (
    <>
      {status === "ready" && (
        <CameraControls
          mode={preferences.cameraMode}
          {...cameraUI}
          onZoom={(factor) => scene.current?.director?.manual(factor)}
          onCenter={() => scene.current?.director?.center()}
          onOverview={() => scene.current?.director?.overview()}
        />
      )}
      {vision.watchers.size > 0 && (
        <div className="vision-tools">
          {visionView.stealth && <span role="status">En sigilo</span>}
          <button
            type="button"
            data-testid="vision-toggle"
            aria-pressed={showCones}
            title={
              showCones ? "Ocultar conos de visión" : "Mostrar conos de visión"
            }
            onClick={() => setShowCones((value) => !value)}
          >
            {showCones ? (
              <Eye size={17} aria-hidden />
            ) : (
              <EyeOff size={17} aria-hidden />
            )}
            Conos de visión
          </button>
        </div>
      )}
      {status !== "ready" && (
        <div className="board-load-status" role="status">
          {status === "loading" ? "Cargando mapa y personajes…" : status}
          {status !== "loading" && (
            <button
              className="button small"
              onClick={() => setAttempt((value) => value + 1)}
            >
              Reintentar gráficos
            </button>
          )}
        </div>
      )}
      <div
        data-board-status={status}
        data-vision-cells={showCones ? vision.cells.size : 0}
        data-searching={vision.searching}
        data-alert={vision.alert}
        className="game-canvas"
        data-stage={game.stage ?? 1}
        ref={host}
        role="img"
        aria-label={`Tablero por casillas. Ronda ${game.round}. ${game.players.map((p) => `${p.name}: casilla ${p.x},${p.y}`).join(". ")}${vision.watchers.size ? `. En búsqueda: ${vision.searching}. En alerta: ${vision.alert}.` : ""}`}
      />
    </>
  );
}
