import { moonImpactMs } from "../animation/moon-effects";
import {
  necromancerRelease,
  necromancerContact,
} from "../animation/necromancer-spells";

import { supportRelease, supportContact } from "../animation/support-spells";
import type { Point } from "./camera-geometry";

export type ShotInput = {
  from: Point;
  targets: Point[];
  path: Point[];
  duration: number;
  ability: string;
  actor: string;
  phase?: number;
  hit: boolean;
};
export type CameraShot = {
  at: number;
  duration: number;
  points: Point[];
  zoom: number;
  shake?: number;
};

// Las esquinas también se expresan en casillas. Reservan espacio para los
// efectos aunque solo haya un blanco junto al lanzador.
function around({ x, y }: Point, radius: number) {
  return [
    { x: x - radius, y: y - radius },
    { x: x + radius, y: y + radius },
  ];
}

// Inicio del vuelo, contacto visual y fuerza del impacto. Algunos golpes
// concluyen justo al final del clip, después del último movimiento de cámara.
function enemyTiming({ actor, phase = 1 }: Pick<ShotInput, "actor" | "phase">) {
  switch (actor) {
    case "goblin":
      return [170 / 440, 250 / 440, 1.5];
    case "goblin-archer":
      return [460 / 750, 1, 1.5];
    case "wisp":
      return [0.5, 1, 2];
    case "sentinel":
    case "snake":
      return [0.4, 650 / 1100, actor === "sentinel" ? 3 : 1.5];
    case "final-boss":
      return [420 / 1100, 850 / 1100, 4];
    case "host":
      return [0.4, 760 / 1100, 3];
    case "varkhul":
    case "ash-miner":
    case "iron-warden":
    case "ember-smith":
    case "lava-imp":
      // strikeTrail inicia la explosión al recorrer el 82 % de 700 ms.
      return [365 / 1100, 939 / 1100, 1.5];
    case "selene":
      return [0.4, moonImpactMs / 1100, 2 + Math.min(3, Math.max(1, phase))];
    case "moon-specter":
    case "crystal-guardian":
    case "abyss-siren":
    case "cursed-willow":
      return [0.4, moonImpactMs / 1100, 2.5];
    default:
      return [0.4, 0.75, 1.5];
  }
}

// El plano de impacto y el cuadro que ralentizamos comparten la misma marca.
export function contactFrame(actor: string, ability: string) {
  const ultimate = ability === "ultimate";
  switch (actor) {
    case "warrior":
      return 0.55;
    case "paladin":
      return ultimate ? 0.536 : 0.74;
    case "archer":
      return ultimate ? 0.81 : 0.79;
    case "mage":
      return 0.78;
    case "necromancer":
      return necromancerContact(ability);
    case "bard":
    case "druid":
      return supportContact(actor, ability);
    default:
      return enemyTiming({ actor })[1];
  }
}

export function attackShots(
  input: ShotInput,
  cinematic: boolean,
): CameraShot[] {
  const { from, targets, path, actor, ability, hit, duration } = input;
  if (!Number.isFinite(duration) || duration < 1) return [];
  const ultimate = ability === "ultimate";
  const end = path.at(-1) ?? targets[0] ?? from;
  const area = [...targets, ...path];
  const full = [from, ...area];
  if (actor === "paladin" && ultimate) full.push(...around(from, 2.5));
  if (actor === "selene") full.push(...around(targets[0] ?? end, 1.5));
  if (
    ultimate &&
    (actor === "warrior" ||
      actor === "archer" ||
      actor === "bard" ||
      actor === "necromancer" ||
      actor === "druid")
  )
    full.push(...around(end, 1.5));

  if (!cinematic || duration < 350)
    return [
      {
        at: 0,
        duration: Math.max(1, Math.min(240, Math.floor(duration / 3))),
        points: full,
        zoom: 1.16,
      },
    ];

  const shots: CameraShot[] = [];
  // Cada transición termina en un instante absoluto del clip. Redondear los
  // límites compartidos evita pisar el siguiente plano por un milisegundo.
  function frame(
    start: number,
    finish: number,
    points: Point[],
    zoom: number,
    shake = 0,
  ) {
    const at = Math.round(start * duration);
    const until = Math.min(Math.floor(duration), Math.round(finish * duration));
    if (until <= at) return;
    shots.push({
      at,
      duration: until - at,
      points,
      zoom,
      ...(hit && shake ? { shake } : {}),
    });
  }

  // Si el actor está lejos del foco anterior, alcanzarlo antes de acercar
  // durante la carga. Un único paneo de varios segundos ocultaría la pose.
  function prepare(finish: number, points: Point[], zoom: number) {
    if (finish * duration < 1200) {
      frame(0, finish, points, zoom);
      return;
    }
    const arrive = 430 / duration;
    frame(0, arrive, points, 1.27);
    frame(arrive, finish, points, zoom);
  }

  if (actor === "paladin" && ultimate) {
    // judgment.ts: golpe de escudo y escombros, dos coronas independientes.
    prepare(0.27, [from], 1.85);
    frame(0.355, 0.425, full, 1.42);
    const contact = contactFrame(actor, ability);
    frame(0.425, contact, full, 1.35, 3);
    frame(contact, 0.664, full, 1.24, 5);
    frame(0.664, 0.812, full, 1.1, 4);
    frame(0.85, 0.97, full, 1.22);
  } else if (actor === "paladin" && ability === "special") {
    prepare(0.32, [from], 1.64);
    frame(0.385, 0.61, full, 1.23);
  } else if (actor === "archer" || (actor === "warrior" && ultimate)) {
    // ranger.ts suelta en los cuadros 60 y 138. El frente de fuego de
    // fury-effects.ts abandona al guerrero a los 3700 ms.
    const fire = actor === "warrior";
    const release = fire ? 3700 / 7760 : ultimate ? 5750 / 8050 : 2500 / 4050;
    const contact = contactFrame(actor, ability);
    prepare(release * 0.63, [from], ultimate ? 1.9 : 1.65);
    // Anticipar la dirección con la primera mitad del trayecto y abrir el
    // campo mientras avanza el frente, incluso si rebasa al primer blanco.
    const launch =
      path.length > 1
        ? [from, ...path.slice(0, Math.ceil(path.length / 2))]
        : full;
    frame(release * 0.74, release, launch, 1.4);
    frame(release, contact, [...area, ...around(end, 1.5)], 1.53);
    frame(contact, fire ? 0.8 : 0.91, full, 1.2, ultimate ? 4.5 : 2);
  } else if (actor === "druid" || actor === "bard" || actor === "necromancer") {
    const release =
      actor === "necromancer"
        ? necromancerRelease(ability)
        : supportRelease(actor, ability);
    const contact = contactFrame(actor, ability);
    prepare(release * 0.75, [from], 1.66);
    frame(release * 0.75, release, full, 1.43);
    frame(release, contact, full, 1.4);
    frame(contact, 0.98, full, 1.22, ultimate ? 3 : 1);
  } else if (actor === "mage") {
    prepare(0.36, [from], 1.76);
    frame(0.39, 0.52, full, 1.46);
    // La descarga enlaza todos los objetivos entre 78 % y 89,5 %.
    // Encuadrar la cadena junta evita paneos bruscos en cada rebote.
    const contact = contactFrame(actor, ability);
    frame(0.52, contact, area.length ? area : full, 1.64);
    frame(contact, 0.96, full, 1.24, ultimate ? 4 : 2);
  } else if (actor === "warrior" || actor === "paladin") {
    const contact = contactFrame(actor, ability);
    prepare(contact * 0.62, full, 1.69);
    frame(contact * 0.65, contact, full, 1.45);
    frame(contact, contact + 0.18, full, 1.28, 3);
  } else {
    const [release, contact, strength] = enemyTiming(input);
    const selene = actor === "selene";
    frame(0, release, selene ? [from] : full, selene ? 1.74 : 1.38);
    frame(release, Math.min(contact, 0.94), full, selene ? 1.32 : 1.23);
    if (contact < 1) frame(contact, 0.96, full, selene ? 1.08 : 1.17, strength);
  }
  return shots;
}
