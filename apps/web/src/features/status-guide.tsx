import { useRef } from "react";
import { chosenPath } from "./talent-menu";
import { Activity } from "lucide-react";
import { abilities, moonEnemies, moonSites, moonSkills } from "@umbral/content";
import type { PlayerView, EnemyView } from "@umbral/protocol";
import {
  combatBadges,
  effectSymbols,
  type Badge,
  type Combatant,
} from "../ui/combat-effects";
import "./status-guide.css";

function BadgeIcon({ badge }: { badge: Badge }) {
  const { path, color } = effectSymbols[badge.kind];
  return (
    <span
      className="status-badge"
      title={badge.description}
      aria-label={badge.description}
      role="img"
      style={{ color }}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
      {badge.value}
    </span>
  );
}

export function StatusBadges({ entity }: { entity: Combatant }) {
  const badges = combatBadges(entity);
  return badges.length ? (
    <span className="status-badges">
      {badges.map((b) => (
        <BadgeIcon key={b.kind} badge={b} />
      ))}
    </span>
  ) : null;
}

const skills = {
  warrior: [
    ["special", "sunder", 2, ""],
    [
      "ultimate",
      "burn",
      2,
      "Abre una fisura recta de hasta 5 casillas en dirección horizontal o vertical. Deja fuego durante 2 fases. Al entrar, cada enemigo recibe 3 de daño una vez por fase.",
    ],
  ],
  druid: [["special", "root", 1, ""]],
  necromancer: [],
  bard: [
    [
      "ultimate",
      "stun",
      1,
      "Afecta al blanco y a los enemigos de sus ocho casillas vecinas con línea de tiro libre desde el blanco.",
    ],
  ],
  mage: [
    [
      "special",
      "freeze",
      1,
      "Congela al blanco, salvo si activa Choque térmico.",
    ],
    [
      "special",
      "slow",
      1,
      "Afecta a los demás enemigos de las ocho casillas vecinas al blanco.",
    ],
    [
      "ultimate",
      "stun",
      1,
      "Alcanza hasta 4 enemigos. El primer blanco debe estar a 2 casillas o menos. Cada salto busca al enemigo más cercano a 2 casillas o menos y pierde un 15% de potencia. Con Superconducción, el aturdimiento dura 2 fases.",
    ],
  ],
  archer: [
    [
      "special",
      "mark",
      2,
      "Dispara tres veces al mismo blanco. La defensa se aplica una sola vez al total.",
    ],
    [
      "ultimate",
      "bleed",
      2,
      "Atraviesa enemigos e ignora la mitad de su armadura. La trayectoria se prolonga hasta 6 casillas, contando pasos horizontales y verticales. Podés apuntar en diagonal.",
    ],
  ],
  paladin: [["basic", "taunt", 1, ""]],
} as const;

const sanctuary = new Map(moonEnemies.map((e) => [e.archetypeId, e.name]));
const sites = new Map(moonSites.map((s) => [s.kind, s]));

export function StatusGuide({
  stage,
  balance,
  lunarSites,
  player,
  enemies,
  perception,
}: {
  player: PlayerView;
  stage?: 1 | 2 | 3;
  balance?: 2;
  lunarSites?: boolean;
  enemies: EnemyView[];
  perception?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const path = chosenPath(player);
  const active = [player, ...enemies].filter(
    (entity) => combatBadges(entity).length,
  );
  return (
    <>
      <button
        className="status-toggle"
        aria-label="Estados"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <span>
          <Activity size={13} aria-hidden="true" /> Estados
        </span>
        <StatusBadges entity={player} />
      </button>
      <dialog
        className="status-guide"
        ref={dialog}
        aria-labelledby="status-title"
      >
        <header>
          <h2 id="status-title">Estados</h2>
          <button className="button" onClick={() => dialog.current?.close()}>
            Cerrar
          </button>
        </header>
        {active.length === 0 && (
          <p>Sin estados activos en tu ficha ni en los enemigos visibles.</p>
        )}
        {active.map((entity) => (
          <section key={entity.id}>
            <h3>{entity.name}</h3>
            {combatBadges(entity).map((b) => (
              <p key={b.kind}>
                <span aria-hidden="true">
                  <BadgeIcon badge={b} />
                </span>
                {b.description}
              </p>
            ))}
          </section>
        ))}
        {path && (
          <section>
            <h3>✦ Especialización · {path.name}</h3>
            <p>{path.description}</p>
          </section>
        )}
        <section>
          <h3>Al acertar con daño</h3>
          <p>Valores base antes de los talentos y el equipo.</p>
          {player.classId === "necromancer" && (
            <>
              <p>
                Especial · Alzás al caído disponible más cercano al blanco por
                tres rondas. Ulti · Golpeás en cruz y los alzás a todos por una
                ronda.
              </p>
              <p>
                Antes de la fase enemiga, cada espíritu inflige 4 de daño al
                rival más cercano, incluso a través de muros. Su casilla sigue
                libre.
              </p>
              <p>
                Cada cuerpo se usa una vez por sala. Los jefes quedan excluidos.
                Sin cuerpos, igual hacés daño.
              </p>
            </>
          )}
          {player.classId === "druid" && (
            <p>
              {balance === 2 &&
                "Especial · Con daño, curás hasta 6 PV a quien más vida le falte, incluida vos. "}
              Ulti · {abilities.druid.ultimate} cura hasta 12 PV a todos los
              héroes vivos del tablero, incluida la druida. Con Primavera, hasta
              17 PV.
            </p>
          )}
          {player.classId === "bard" && (
            <p>
              Especial · {abilities.bard.special} restaura hasta 75 de recurso a
              los demás aliados vivos del tablero. Con Bis, hasta 100.
            </p>
          )}
          {skills[player.classId].map(([skill, kind, n, detail]) => {
            const symbol = effectSymbols[kind];
            const name =
              skill === "basic"
                ? "Básico"
                : (skill === "special" ? "Especial · " : "Ulti · ") +
                  abilities[player.classId][skill];
            const description = `${name} · ${symbol.name} durante ${n === 1 ? "1 fase enemiga" : "2 fases enemigas"}. ${symbol.detail} ${detail}`;
            return (
              <p key={kind}>
                <span aria-hidden="true">
                  <BadgeIcon badge={{ kind, value: String(n), description }} />
                </span>
                {description}
              </p>
            );
          })}
        </section>
        <section>
          {perception && (
            <>
              <h3>Sigilo y alarmas</h3>
              <p>
                Mientras nadie vea ni busque al grupo, tenés seis pasos sin
                tirar. Evitá los conos del tablero. Los muros cortan la visión.
              </p>
              <p>
                Si abrís el combate y acertás, el ataque multiplica la base del
                D20 por 1,50 sin tirar el D6. Incluso si fallás, revelás tu
                posición.
              </p>
              <p>
                ¡Alerta! indica que un enemigo ve al grupo. Quienes lo vean
                reciben la alarma. El signo de pregunta indica que investigan la
                última posición conocida durante dos fases enemigas.
              </p>
            </>
          )}
          <h3>Crítico</h3>
          <p>
            Un 6 en el D6 de daño es crítico si el golpe causa daño. Tanto el 5
            como el 6 multiplican la base por 1,50. El 20 del D20 no suma otra
            bonificación.
          </p>
          <h3>Esquiva</h3>
          <p>
            En la expedición, frená la aguja en verde o azul para esquivar. A
            una casilla, la ruleta gira más rápido y el margen se achica.
          </p>
          <p>
            En mapas abiertos, si el ataque falla por poco, el blanco esquiva.
            El margen es tres veces su evasión, redondeado al entero más
            cercano. Un 100 en el D100 siempre es un fallo simple.
          </p>
          <p>La evasión combina el 70% de Esquive y el 30% de Agilidad.</p>
          <h3>Contraataque</h3>
          <p>
            En la ruleta de esquive, solo el centro azul permite devolver el
            golpe. En mapas abiertos, la respuesta es automática al esquivar.
            Necesitás alcance básico y línea de tiro libre. Podés contraatacar
            una vez por fase enemiga, sin gastar acción, recurso ni dados.
          </p>
          <p>
            El daño base es 8 × la potencia de tu clase, redondeado hacia abajo.
            Se resta la armadura o, para el daño mágico, la resistencia mágica.
            Cuentan Armadura rota y Marca. No se activan pasivas ni se aplican
            estados.
          </p>
        </section>
        {lunarSites && (
          <section>
            <h3>Objetos del Santuario</h3>
            <p>
              Acercate hasta la casilla o a un paso horizontal o vertical. Cada
              uso consume la acción del turno.
            </p>
            {Array.from(sites.values(), (site) => (
              <p key={site.kind}>
                <strong>{site.name}</strong> · {site.description}
              </p>
            ))}
          </section>
        )}
        <section>
          <h3>Enemigos</h3>
          {stage === 2 ? (
            Array.from(sanctuary, ([id, name]) => (
              <p key={id}>
                <strong>{name}</strong> · {moonSkills[id]}
              </p>
            ))
          ) : (
            <p>El Eco errante inflige daño mágico.</p>
          )}
          {(stage !== 2 || lunarSites) && (
            <p>
              La serpiente del cofre envenena al acertar con daño.{" "}
              {effectSymbols.poison.detail}
            </p>
          )}
        </section>
      </dialog>
    </>
  );
}
